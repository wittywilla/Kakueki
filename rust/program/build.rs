/// Everything the program shows is inside it. Run `npm run course` first.
fn main() {
    let from: Vec<(std::path::PathBuf, String)> = [("../../client", "client"), ("../build/course", "course"), ("../../third_party/kanjivg/strokes.json", "strokes.json"), ("../../LICENSE", "LICENSE"), ("../../LICENSE-CONTENT", "LICENSE-CONTENT"), ("../../CREDITS.md", "CREDITS.md")].map(|(from, to)| { println!("cargo:rerun-if-changed={from}"); (from.into(), to.into()) }).into();
    let out = std::path::Path::new(&std::env::var("OUT_DIR").unwrap()).join("pack.bin"); println!("cargo:rustc-env=KAKUEKI_PACK={}", kakueki_pack::make(&from, &out).expect("The course isn't there yet. Run `npm run course` in the rust folder."));
}
