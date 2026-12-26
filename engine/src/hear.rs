//! What happens at the window, in the words of the script.
use crate::app::Running;
use crate::script::Input;
use std::time::Instant;
use winit::{
    event::{ElementState, MouseButton, MouseScrollDelta, TouchPhase, WindowEvent},
    keyboard::PhysicalKey,
};

impl Running {
    fn point(&self, kind: u32, id: u64, touch: bool, x: f64, y: f64) -> Input {
        let scale = self.window.scale_factor();
        Input::Point { kind, id, touch, x: x / scale, y: y / scale }
    }
    fn full(&self) {
        let now = self.window.fullscreen().is_some();
        let mut s = self.screen.borrow_mut();
        (s.full, s.turn_full) = (!now, Some(!now));
    }
    pub fn on(&mut self, e: WindowEvent) -> Result<(), String> {
        let said = match e {
            WindowEvent::RedrawRequested => return self.draw(),
            WindowEvent::Resized(s) => {
                self.gpu.borrow_mut().resize(s.width, s.height);
                return Ok(());
            }
            WindowEvent::Focused(on) => {
                self.last = Instant::now();
                Input::Focus(on)
            }
            WindowEvent::Occluded(away) => {
                self.last = Instant::now();
                self.seen = !away;
                Input::Seen(!away)
            }
            WindowEvent::KeyboardInput { event, .. } => {
                let PhysicalKey::Code(k) = event.physical_key else {
                    return Ok(());
                };
                let (code, down) = (format!("{k:?}"), event.state == ElementState::Pressed);
                if code == "F11" && down && !event.repeat {
                    self.full();
                }
                if let Some(t) = event.text.filter(|t| down && !t.chars().any(char::is_control)) {
                    self.script.input(&Input::Text(t.to_string()))?;
                }
                Input::Key { code, down, repeat: event.repeat }
            }
            WindowEvent::CursorMoved { position, .. } => {
                self.mouse = (position.x, position.y);
                self.point(1, 0, false, position.x, position.y)
            }
            WindowEvent::MouseInput { state, button, .. } => {
                let id = match button {
                    MouseButton::Left => 0,
                    MouseButton::Right => 2,
                    _ => 1,
                };
                self.point(if state == ElementState::Pressed { 0 } else { 2 }, id, false, self.mouse.0, self.mouse.1)
            }
            WindowEvent::MouseWheel { delta, .. } => Input::Wheel(match delta {
                MouseScrollDelta::LineDelta(_, y) => -y as f64 * 40.0,
                MouseScrollDelta::PixelDelta(p) => -p.y,
            }),
            WindowEvent::Touch(t) => {
                let kind = match t.phase {
                    TouchPhase::Started => 0,
                    TouchPhase::Moved => 1,
                    TouchPhase::Ended | TouchPhase::Cancelled => 2,
                };
                self.point(kind, t.id, true, t.location.x, t.location.y)
            }
            _ => return Ok(()),
        };
        self.script.input(&said)
    }
}
