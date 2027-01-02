import Foundation

// Short ways to say things that iOS 15 has no short way for.
extension URL {
    static let library = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
    static let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    /// As written, without the percent signs. `path` by itself drops a slash at the end.
    var wholePath: String { URLComponents(url: self, resolvingAgainstBaseURL: true)?.path ?? path }
    func file(_ name: String) -> URL { appendingPathComponent(name, isDirectory: false) }
    func folder(_ name: String) -> URL { appendingPathComponent(name, isDirectory: true) }
}
