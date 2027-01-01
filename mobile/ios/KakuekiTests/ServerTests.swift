import Foundation
import Testing
import UIKit
import WebKit
#if FULL
@testable import Kakueki
#else
@testable import KakuekiLite
#endif

/// The same table the page and the Android app are tested against.
private struct Addresses: Decodable {
    let open: [String: Bool], same: [[String]], other: [[String]]
    static let all: Addresses = {
        let file = Bundle(for: Marker.self).url(forResource: "addresses", withExtension: "json")!
        return try! JSONDecoder().decode(Addresses.self, from: Data(contentsOf: file))
    }()
}
private final class Marker {}
private func server(_ text: String) -> Server { text == Server.demo.url.absoluteString ? .demo : Server(text)! }

@MainActor struct ServerTests {
    @Test func plainHttpOnlyAtHome() {
        for (address, allowed) in Addresses.all.open { #expect((Server(address) != nil) == allowed, "\(address)") }
    }

    @Test func onlyTheChosenServerCounts() {
        for pair in Addresses.all.same { #expect(server(pair[0]).owns(URL(string: pair[1])), "\(pair)") }
        for pair in Addresses.all.other { #expect(!server(pair[0]).owns(URL(string: pair[1])), "\(pair)") }
    }

    @Test func onlyTheMicrophoneAndOnlyForTheServer() {
        let mine = server("https://kakueki.example.com/")
        #expect(StationViewController.mayListen(mine, "https", "kakueki.example.com", 0, .microphone))
        #expect(!StationViewController.mayListen(mine, "https", "kakueki.example.com", 0, .camera))
        #expect(!StationViewController.mayListen(mine, "https", "kakueki.example.com", 0, .cameraAndMicrophone))
        #expect(!StationViewController.mayListen(mine, "https", "evil.example", 0, .microphone))
        #expect(!StationViewController.mayListen(mine, "http", "kakueki.example.com", 0, .microphone))
    }

    @Test func noArbitraryLoads() {
        let rules = Bundle.main.infoDictionary?["NSAppTransportSecurity"] as? [String: Any]
        #expect(rules?.keys.sorted() == ["NSAllowsLocalNetworking"])
    }

    @Test func thePageAndItsPicturesAreInside() {
        for file in ["index.html", "connect.css", "connect.js", "address.js", "mike-wave.svg", "mike-think.svg"] {
            #expect(FileManager.default.fileExists(atPath: Bundle.main.resourceURL!.appending(path: "shared/\(file)").path()), "\(file)")
        }
    }

    @Test func theOfflineListIsReadFromTheServiceWorker() {
        #expect(KeptPages.files(in: "const CACHE = 'x';\nconst SHELL = ['/', '/app.js', '/icons/icon-192.png'];\nconst other = ['/no.js'];") == ["", "app.js", "icons/icon-192.png"])
        #expect(KeptPages.files(in: "nothing here").isEmpty)
    }

    /// From the smallest split-screen window to the largest iPad, upright and sideways.
    @Test(arguments: [CGSize(width: 320, height: 480), CGSize(width: 375, height: 667), CGSize(width: 667, height: 375), CGSize(width: 440, height: 956), CGSize(width: 620, height: 850), CGSize(width: 850, height: 620), CGSize(width: 744, height: 1133), CGSize(width: 1376, height: 1032)])
    func theFirstScreenFits(_ size: CGSize) async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let window = UIWindow(windowScene: scene), page = ConnectViewController(server: nil, why: nil)
        // iOS turns a window back upright if it's the same size as the screen on its side, so only the page gets the size.
        let room = UIViewController()
        room.addChild(page)
        room.view.addSubview(page.view)
        window.rootViewController = room
        page.view.frame = CGRect(origin: .zero, size: size)
        window.isHidden = false
        defer { window.isHidden = true }
        let web = try #require(page.view as? WKWebView)
        for _ in 0..<100 where try await web.evaluateJavaScript("!!globalThis.KakuekiAddress && innerWidth > 0") as? Bool != true { try await Task.sleep(for: .milliseconds(50)) }
        try await Task.sleep(for: .milliseconds(300))
        let wide = try await web.evaluateJavaScript("innerWidth") as? Int
        #expect(wide == Int(size.width))
        let outside = try await web.evaluateJavaScript("[...document.querySelectorAll('h1,h2,p,small,input,button,img')].filter(e => e.offsetParent && (e.getBoundingClientRect().left < 0 || e.getBoundingClientRect().right > innerWidth || e.scrollWidth > e.clientWidth + 1)).map(e => e.id || e.tagName).join()") as? String
        #expect(outside == "")
        // White on white once the card is under the clock, unless the strip comes in.
        let strip = try #require(web.subviews.first { $0.backgroundColor == UIColor(named: "Night") && !($0 is UIScrollView) })
        #expect(strip.alpha == 0)
        web.scrollView.contentOffset.y = 100
        #expect(strip.alpha == 1)
        web.scrollView.contentOffset.y = 0
        if let folder = ProcessInfo.processInfo.environment["SHOTS"] {
            let picture = try await web.takeSnapshot(configuration: nil)
            try picture.jpegData(compressionQuality: 0.7)?.write(to: URL(filePath: "\(folder)/\(Int(size.width))x\(Int(size.height)).jpg"))
        }
    }
}
