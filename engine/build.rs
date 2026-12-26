//! On Windows the picture and the name of the app are part of the program itself, so there a finished game builds the engine once with
//! BACKLOT_ICON and BACKLOT_NAME set (`backlot build` does that).
fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-env-changed=BACKLOT_ICON");
    println!("cargo:rerun-if-env-changed=BACKLOT_NAME");
    #[cfg(windows)]
    {
        let name = std::env::var("BACKLOT_NAME").unwrap_or_else(|_| "Backlot".into());
        let mut r = winresource::WindowsResource::new();
        r.set("ProductName", &name).set("FileDescription", &name);
        if let Ok(icon) = std::env::var("BACKLOT_ICON") {
            r.set_icon(&icon);
        }
        r.compile().expect("the picture of the app");
    }
}
