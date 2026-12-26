//! On Windows the picture and the name of the app are part of the program itself, so there a finished game builds the engine once with
//! RAKIT_ICON and RAKIT_NAME set (`rakit build` does that).
fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-env-changed=RAKIT_ICON");
    println!("cargo:rerun-if-env-changed=RAKIT_NAME");
    #[cfg(windows)]
    {
        let name = std::env::var("RAKIT_NAME").unwrap_or_else(|_| "Rakit".into());
        let mut r = winresource::WindowsResource::new();
        r.set("ProductName", &name).set("FileDescription", &name);
        if let Ok(icon) = std::env::var("RAKIT_ICON") {
            r.set_icon(&icon);
        }
        r.compile().expect("the picture of the app");
    }
}
