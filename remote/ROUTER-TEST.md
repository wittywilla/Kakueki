# The test with a real router

Nothing here could test a real router, a phone network or a real phone, so this needs a person. It takes about 20 minutes. It uses a test server with empty data. Your own server and progress aren't touched.

You need the owner's pages for this (`claude/server-ui-dc26d6`) merged with this branch, Node 24, Rust 1.95, and a phone with mobile data.

**1. Build the connection.** From the project folder:

```bash
(cd remote && cargo build --release)
```

**2. Start a test server.** Keep this window open.

```bash
DATA_DIR=/tmp/kakueki-router-test HOST=0.0.0.0 PORT=4680 KAKUEKI_REMOTE="$PWD/remote/target/release/kakueki-remote" node server/index.js
```

**3. Turn it on.** Open `http://localhost:4680` on that computer and make an account. Then open `http://localhost:4680/server.html#/devices/away`, choose **Home and away**, and let Kakueki ask your router. Write down what it says.

- **It opened the port:** carry on.
- **The router said no, or didn't answer:** turn on UPnP in the router, or add a rule there for UDP port 4650 to this computer. Then enter your home's address on the same page.
- **Your address is shared:** this can't work with your internet provider. That's a result too.

**4. Put a test app on the phone.** Run `mobile/tools/remote.sh android` or `mobile/tools/remote.sh ios` first, then build and install Kakueki as in `docs/MOBILE.md`.

**5. Connect at home.** With the phone on your Wi-Fi, go to Settings, **Connect to a server**, and enter this computer's address with `:4680`. Choose **Connect at home and away**.

**6. Leave home.** Turn off Wi-Fi on the phone, open Kakueki, and press **Sync now** in Settings. Under **Use this server away from home** it should say **Connected from away.**

**7. Try what usually goes wrong.** Write down what happens each time:

- Close Kakueki, wait ten minutes, and open it again on mobile data.
- Go back to Wi-Fi, then to mobile data again.
- Use another Wi-Fi, such as a friend's, a café's or a school's.
- Stop the test server and start it again with the same command, while the phone is away.
- Remove the phone's access, and check that it says so.

**8. Finish.** Choose **Home only** on the server's page, and check in your router that the rule named **Kakueki** is gone. Then stop the server with Ctrl+C, and delete `/tmp/kakueki-router-test`.

What we need to know: the router's make and model, the internet provider, the phone and its network, and what worked.
