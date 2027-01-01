import AVFoundation
import UIKit
import WebKit

/// The first screen. It's a page inside the app (mobile/shared), and the only page that can ask the app to do things.
final class ConnectViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    private let server: Server?, why: String?
    private var web: WKWebView!, scrolled: NSKeyValueObservation?
    private let folder = Bundle.main.resourceURL!.folder("shared")

    init(server: Server?, why: String?) { self.server = server; self.why = why; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("not used") }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let settings = WKWebViewConfiguration()
        settings.websiteDataStore = .nonPersistent()
        settings.userContentController.addScriptMessageHandler(WeakHandler(self), contentWorld: .page, name: "kakueki")
        web = WKWebView(frame: .zero, configuration: settings)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Night")
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view = web
        // The page scrolls under the clock, which would be white on white. The strip stays out of sight until then, as the page's sky shades a little.
        let strip = UIView()
        strip.alpha = 0
        strip.backgroundColor = UIColor(named: "Night")
        strip.isUserInteractionEnabled = false
        strip.translatesAutoresizingMaskIntoConstraints = false
        web.addSubview(strip)
        NSLayoutConstraint.activate([strip.topAnchor.constraint(equalTo: web.topAnchor), strip.leadingAnchor.constraint(equalTo: web.leadingAnchor), strip.trailingAnchor.constraint(equalTo: web.trailingAnchor), strip.bottomAnchor.constraint(equalTo: web.safeAreaLayoutGuide.topAnchor)])
        scrolled = web.scrollView.observe(\.contentOffset) { [weak strip] scroll, _ in MainActor.assumeIsolated { strip?.alpha = min(1, max(0, scroll.contentOffset.y / 24)) } }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        web.loadFileURL(folder.file("index.html"), allowingReadAccessTo: folder)
    }

    // Nothing but our own page ever loads here.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.isFileURL == true ? .allow : .cancel
    }

    static func start(_ server: Server?, _ why: String?, camera: Bool) -> [String: Any] {
        ["server": server?.url.absoluteString ?? "", "why": why ?? "", "camera": camera, "edition": Edition.name].merging(Edition.full ? ["inside": true] : [:]) { $1 }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard let ask = message.body as? [String: Any], let what = ask["what"] as? String else { return (nil, "unclear") }
        let address = ask["url"] as? String ?? ""
        switch what {
        case "start":
            return (Self.start(server, why, camera: AVCaptureDevice.default(for: .video) != nil), nil)
        case "check":
            // Only iOS's own rule for local addresses applies to plain http, so a name such as "my-nas" and numbers work, and public names don't.
            guard let server = Server(address) else { return (["failed": "insecure"], nil) }
            return (await Checker.check(server), nil)
        case "open":
            if let server = address == Server.demo.url.absoluteString ? .demo : Server(address) { root?.open(server) }
        case "inside":
            if Edition.full { root?.open(.inside) }
        case "demo":
            root?.open(.demo)
        case "browse":
            if let url = URL(string: address), url.scheme == "https" { await UIApplication.shared.open(url) }
        case "scan":
            return (["text": await ScannerViewController.scan(from: self) ?? ""], nil)
        default: break
        }
        return ([String: Any](), nil)
    }
}

/// WebKit holds on to its message handlers, so this one doesn't hold on to us.
private final class WeakHandler: NSObject, WKScriptMessageHandlerWithReply {
    weak var target: ConnectViewController?
    init(_ target: ConnectViewController) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        await target?.userContentController(controller, didReceive: message) ?? (nil, "gone")
    }
}
