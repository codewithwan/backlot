//! Lines to other games: plain TCP with a length before every message, and a shout over the Wi-Fi so that friends find each other. Nothing
//! is opened before the script asks for it, nothing here waits, and what a message says is nobody's business here.
use rquickjs::{Ctx, Function, Object, Result};
use std::{
    cell::RefCell,
    collections::HashMap,
    io::{ErrorKind, Read, Write},
    net::{TcpListener, TcpStream, ToSocketAddrs, UdpSocket},
    rc::Rc,
    sync::mpsc::{Receiver, channel},
    thread,
    time::Duration,
};

/// The longest message, and how much may wait to be sent before the line counts as broken.
const MOST: usize = 400_000;
const WAITING: usize = 4_000_000;
/// Lines at the same time: more than one world can hold.
const LINES: usize = 16;

struct Line {
    s: TcpStream,
    /// What has come in and is not whole yet, and what still has to go out.
    come: Vec<u8>,
    go: Vec<u8>,
    dead: bool,
}
impl Line {
    fn new(s: TcpStream) -> Option<Self> {
        s.set_nonblocking(true).ok()?;
        // small messages, often: none of them should wait for the next
        let _ = s.set_nodelay(true);
        Some(Self { s, come: vec![], go: vec![], dead: false })
    }
    fn send(&mut self, text: &str) {
        if text.len() > MOST || self.go.len() > WAITING {
            self.dead = true;
            return;
        }
        self.go.extend_from_slice(&(text.len() as u32).to_be_bytes());
        self.go.extend_from_slice(text.as_bytes());
        self.push();
    }
    fn push(&mut self) {
        while !self.go.is_empty() {
            match self.s.write(&self.go) {
                Ok(0) => return self.dead = true,
                Ok(n) => drop(self.go.drain(..n)),
                Err(e) if e.kind() == ErrorKind::WouldBlock => return,
                Err(e) if e.kind() == ErrorKind::Interrupted => {}
                Err(_) => return self.dead = true,
            }
        }
    }
    /// Every whole message that has come in.
    fn pull(&mut self) -> Vec<String> {
        let mut part = [0u8; 16384];
        // never so much at once that a picture waits for it
        for _ in 0..64 {
            match self.s.read(&mut part) {
                Ok(0) => {
                    self.dead = true;
                    break;
                }
                Ok(n) => self.come.extend_from_slice(&part[..n]),
                Err(e) if e.kind() == ErrorKind::Interrupted => {}
                Err(e) => {
                    self.dead |= e.kind() != ErrorKind::WouldBlock;
                    break;
                }
            }
        }
        let (mut out, mut at) = (vec![], 0);
        while let Some(head) = self.come.get(at..at + 4) {
            let long = u32::from_be_bytes([head[0], head[1], head[2], head[3]]) as usize;
            if long > MOST {
                self.dead = true;
                break;
            }
            let Some(body) = self.come.get(at + 4..at + 4 + long) else { break };
            match std::str::from_utf8(body) {
                Ok(t) => out.push(t.to_owned()),
                Err(_) => self.dead = true,
            }
            at += 4 + long;
        }
        self.come.drain(..at);
        out
    }
}
#[derive(Default)]
struct Net {
    next: u32,
    lines: HashMap<u32, Line>,
    /// Still looking for the other side: a name can take seconds to be found.
    calls: HashMap<u32, Receiver<Option<TcpStream>>>,
    door: Option<TcpListener>,
    voice: Option<UdpSocket>,
    ear: Option<UdpSocket>,
}
type Said = (String, u32, String);

impl Net {
    fn id(&mut self) -> u32 {
        self.next += 1;
        self.next
    }
    fn connect(&mut self, to: String) -> u32 {
        let id = self.id();
        let (tx, rx) = channel();
        thread::spawn(move || {
            let found = to.to_socket_addrs().ok().and_then(|mut all| all.find_map(|a| TcpStream::connect_timeout(&a, Duration::from_secs(5)).ok()));
            let _ = tx.send(found);
        });
        self.calls.insert(id, rx);
        id
    }
    /// Others can come in from now on. Gives back the port, or 0.
    fn listen(&mut self, port: u16) -> u16 {
        // if somebody else has it any other will do: the shout says which
        let l = TcpListener::bind(("0.0.0.0", port)).or_else(|_| TcpListener::bind(("0.0.0.0", 0)));
        let Ok(l) = l else { return 0 };
        if l.set_nonblocking(true).is_err() {
            return 0;
        }
        let port = l.local_addr().map_or(0, |a| a.port());
        self.door = Some(l);
        port
    }
    /// To every computer on this Wi-Fi.
    fn shout(&mut self, port: u16, text: &str) {
        if self.voice.is_none() {
            self.voice = UdpSocket::bind(("0.0.0.0", 0)).ok().filter(|s| s.set_broadcast(true).is_ok() && s.set_nonblocking(true).is_ok());
        }
        if let Some(s) = &self.voice {
            let _ = s.send_to(text.as_bytes(), ("255.255.255.255", port));
        }
    }
    /// Hears such shouts, or no longer (0).
    fn hark(&mut self, port: u16) -> bool {
        self.ear = if port == 0 { None } else { UdpSocket::bind(("0.0.0.0", port)).ok().filter(|s| s.set_nonblocking(true).is_ok()) };
        self.ear.is_some()
    }
    fn welcome(&mut self, out: &mut Vec<Said>) {
        while let Some(Ok((s, from))) = self.door.as_ref().map(TcpListener::accept) {
            if self.lines.len() >= LINES {
                continue;
            }
            if let Some(l) = Line::new(s) {
                let id = self.id();
                self.lines.insert(id, l);
                out.push(("new".into(), id, from.ip().to_string()));
            }
        }
    }
    fn poll(&mut self) -> Vec<Said> {
        let mut out = vec![];
        let done: Vec<_> = self.calls.iter().filter_map(|(id, rx)| rx.try_recv().ok().map(|s| (*id, s))).collect();
        for (id, s) in done {
            self.calls.remove(&id);
            match s.and_then(Line::new) {
                Some(l) => {
                    self.lines.insert(id, l);
                    out.push(("open".into(), id, String::new()));
                }
                None => out.push(("gone".into(), id, String::new())),
            }
        }
        self.welcome(&mut out);
        for (id, l) in &mut self.lines {
            l.push();
            out.extend(l.pull().into_iter().map(|t| ("text".into(), *id, t)));
            if l.dead {
                out.push(("gone".into(), *id, String::new()));
            }
        }
        self.lines.retain(|_, l| !l.dead);
        let mut part = [0u8; 512];
        while let Some(Ok((n, from))) = self.ear.as_ref().map(|s| s.recv_from(&mut part)) {
            if let Ok(t) = std::str::from_utf8(&part[..n]) {
                out.push(("near".into(), 0, format!("{} {t}", from.ip())));
            }
        }
        out
    }
}

pub fn door<'js>(ctx: &Ctx<'js>, e: &Object<'js>) -> Result<()> {
    let (net, o) = (Rc::new(RefCell::new(Net::default())), Object::new(ctx.clone())?);
    let n = net.clone();
    o.set("connect", Function::new(ctx.clone(), move |to: String| n.borrow_mut().connect(to))?)?;
    let n = net.clone();
    o.set("listen", Function::new(ctx.clone(), move |port: u16| n.borrow_mut().listen(port))?)?;
    let n = net.clone();
    // nobody new comes in any more; who is in stays
    o.set("lock", Function::new(ctx.clone(), move || n.borrow_mut().door = None)?)?;
    let n = net.clone();
    let send = move |id: u32, text: String| {
        if let Some(l) = n.borrow_mut().lines.get_mut(&id) {
            l.send(&text);
        }
    };
    o.set("send", Function::new(ctx.clone(), send)?)?;
    let n = net.clone();
    let close = move |id: u32| {
        let mut n = n.borrow_mut();
        n.calls.remove(&id);
        if let Some(mut l) = n.lines.remove(&id) {
            l.push();
        }
    };
    o.set("close", Function::new(ctx.clone(), close)?)?;
    let n = net.clone();
    o.set("shout", Function::new(ctx.clone(), move |port: u16, text: String| n.borrow_mut().shout(port, &text))?)?;
    let n = net.clone();
    o.set("hark", Function::new(ctx.clone(), move |port: u16| n.borrow_mut().hark(port))?)?;
    // [what, which line, text] for everything since the last time
    let poll = move || net.borrow_mut().poll().into_iter().map(|(k, id, t)| vec![k, id.to_string(), t]).collect::<Vec<_>>();
    o.set("poll", Function::new(ctx.clone(), poll)?)?;
    e.set("net", o)
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Two of them on one computer: found, heard, whole, and gone.
    #[test]
    fn talks() {
        let (mut a, mut b) = (Net::default(), Net::default());
        let port = a.listen(0);
        assert!(port > 0);
        let id = b.connect(format!("127.0.0.1:{port}"));
        let long = "x".repeat(300_000);
        let (mut from, mut heard, mut open) = (0, vec![], false);
        for _ in 0..400 {
            for (k, i, t) in a.poll() {
                match k.as_str() {
                    "new" => from = i,
                    "text" => heard.push(t),
                    _ => {}
                }
            }
            for (k, i, _) in b.poll() {
                if k == "open" && i == id {
                    open = true;
                    b.lines.get_mut(&id).unwrap().send("héllo");
                    b.lines.get_mut(&id).unwrap().send(&long);
                }
            }
            if heard.len() == 2 {
                break;
            }
            thread::sleep(Duration::from_millis(5));
        }
        assert!(open && from > 0);
        assert_eq!(heard[0], "héllo");
        assert_eq!(heard[1].len(), long.len());
        b.lines.clear();
        thread::sleep(Duration::from_millis(30));
        assert!(a.poll().iter().any(|(k, i, _)| k == "gone" && *i == from));
        let nowhere = b.connect("127.0.0.1:1".into());
        thread::sleep(Duration::from_millis(100));
        assert!(b.poll().iter().any(|(k, i, _)| k == "gone" && *i == nowhere));
    }
}
