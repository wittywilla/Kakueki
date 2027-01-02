import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var root: RootViewController? { window?.rootViewController as? RootViewController }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = RootViewController(choosing: options.shortcutItem != nil)
        window.makeKeyAndVisible()
        self.window = window
    }

    // The connection to a server from away lasts only while the app is on the screen.
    func sceneWillEnterForeground(_ scene: UIScene) { Remote.open() }
    func sceneDidEnterBackground(_ scene: UIScene) { Remote.close() }

    // "Change server" on the Home Screen icon. It works even when the server's own pages don't.
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        root?.chooseServer()
        completionHandler(root != nil)
    }
}

/// Shows the course inside the app, the server, or the screen for choosing one.
final class RootViewController: UIViewController {
    private var current: UIViewController?
    private let choosing: Bool

    init(choosing: Bool) { self.choosing = choosing; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("not used") }

    override var childForStatusBarStyle: UIViewController? { current }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Night")
        if choosing { chooseServer() } else if let server = Saved.server { open(server) } else if Edition.full { open(.inside) } else { chooseServer() }
    }

    func open(_ server: Server) {
        let next = server.isInside ? nil : server
        if next != Saved.server { Reminders.clear() } // another place has other progress, and its page sets its own
        Saved.server = next
        show(StationViewController(server: server))
    }

    /// `why` is the reason the server couldn't be reached, if that's what brought us here.
    func chooseServer(why: String? = nil) { show(ConnectViewController(server: Saved.server, why: why)) }

    private func show(_ next: UIViewController) {
        if let old = current { old.willMove(toParent: nil); old.view.removeFromSuperview(); old.removeFromParent() }
        addChild(next)
        next.view.frame = view.bounds
        next.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(next.view)
        next.didMove(toParent: self)
        current = next
        setNeedsStatusBarAppearanceUpdate()
    }
}

extension UIViewController {
    var root: RootViewController? { parent as? RootViewController }
}
