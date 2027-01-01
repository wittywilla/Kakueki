# Kakueki with AltStore

> [!IMPORTANT]
> **Kakueki's files aren't up yet,** so you can't finish these steps today. You can still see what's involved. Nobody has tried this on a real iPhone or iPad yet either. We'll take this note away when both are done.

**For now, [use Kakueki in your web browser](IPHONE.md).** It's the way we recommend on an iPhone or iPad. It has no time limit, and it doesn't need any of this.

## What AltStore is

[AltStore](https://altstore.io) is a free app from other developers. It installs apps on your iPhone or iPad that aren't in Apple's App Store. It works with a helper on your computer, called AltServer.

**With a free Apple Account, each app opens for 7 days.** Then it has to be refreshed. Nothing is lost if you forget: refresh it, and it opens again. AltStore can do this by itself when your computer is nearby.

## What you need

- An iPhone or iPad with iOS or iPadOS 15 or later
- A Mac with macOS 11 or later, or a PC with Windows 10 or later
- A cable, for the first time
- An Apple Account. A free one is enough. AltStore says your password goes only to Apple. You can make a second free account for this if you'd rather
- About 3 GB free for **Kakueki**, which has everything inside. **Kakueki Lite** is tiny, but [needs a server](MOBILE.md)

## 1. Put AltStore on your device

If your iPhone or iPad is older, AltServer may say that the newest AltStore doesn't fit. Choose the older version it offers.

### From a Mac

1. [Download AltServer](https://altstore.io). Move it to Applications and open it. Its icon appears in the menu bar.
2. Connect your iPhone or iPad with the cable, and unlock it. If it asks, tap **Trust**.
3. In Finder, choose your device. Turn on **Show this iPhone when on WiFi**, or the same for an iPad.
4. Click the AltServer icon, choose **Install AltStore**, then your device.
5. Type your Apple Account's email and password. Wait for the message that says it's done.

### From Windows

1. Install [iTunes from the Microsoft Store](https://apps.microsoft.com/detail/9pb2mz1zmb1s).
2. [Download AltServer](https://altstore.io), unzip it and open `Setup.exe`.
3. Search for AltServer in the taskbar, and choose **Run as administrator**. If Windows asks about networks, allow private ones.
4. Connect your iPhone or iPad with the cable, and unlock it. If it asks, tap **Trust**.
5. Open iTunes, sign in, and turn on Wi-Fi sync for your device.
6. Click the AltServer icon at the bottom right, choose **Install AltStore**, then your device.
7. Type your Apple Account's email and password. Wait for the message that says it's done.

## 2. Let it open

On your iPhone or iPad:

1. Open **Settings > General > VPN & Device Management**. It's near the bottom, and its name can vary.
2. Choose your Apple Account, then **Trust**.
3. On iOS or iPadOS 16 and later, open **Settings > Privacy & Security > Developer Mode** and turn it on. Your device restarts.

## 3. Add Kakueki

Keep your computer on with AltServer open, and your device on the same Wi-Fi or connected by cable.

1. Open AltStore. Sign in with the same Apple Account if it asks.
2. Go to **Sources**, tap **+**, and type `https://kakueki.app/altstore/altstore.json`. Then tap **ADD**.
3. Choose **Kakueki** or **Kakueki Lite**, and tap **FREE**. Kakueki is a big download, so use Wi-Fi.

**Do you have Kakueki's file instead?** It ends in `.ipa`. Save it on your iPhone or iPad. In AltStore, go to **My Apps**, tap **+** and choose the file.

**Does AltStore close while it installs Kakueki?** That may happen on an older iPhone with little memory, because Kakueki is a download of about 480 MB. Close your other apps, connect the cable and try again. If it still closes, use [the browser](IPHONE.md), or Kakueki Lite with a server.

## What Kakueki asks for

It's the same as in any other copy of Kakueki: the microphone for speaking, and the local network and camera if you connect to a server. It only asks when you use them, and you can say no. [What each one is for, and how to change your mind](PERMISSIONS.md)

**Lesson reminders** are on their way. They've worked in a simulated iPhone, but nobody has tried them in a copy from AltStore.

## Every 7 days

**To let AltStore do it,** turn on **Background Refresh** in AltStore's settings, and **Background App Refresh** in your device's settings. Leave AltServer running on your computer, on the same Wi-Fi.

**To do it yourself,** open AltStore, go to **My Apps** and tap **Refresh All**. Your computer needs to be on, with AltServer open.

**Has AltStore itself stopped opening?** Install it again from AltServer, over the old one. Don't delete anything first.

## Update without losing progress

> [!WARNING]
> Deleting Kakueki deletes the progress inside it. Update it without deleting it.

1. In Kakueki, open Settings and press **Export my data**. Keep the file somewhere outside the app. With Kakueki Lite you can skip this, because your progress is on your server.
2. In AltStore, go to **My Apps** and tap **Update** beside Kakueki.

**Always use the same Apple Account.** A different one installs a second, empty Kakueki. If that happens, or when you move to the official app one day, use **Export my data** in the old one and **Restore my data** in the new one.

## Apple's limits

With a free account, you can have three apps like this at once. AltStore is one of them, so there's room for two more. Kakueki and Kakueki Lite each count as one.
