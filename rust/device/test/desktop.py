# A stand-in for the part of a Linux desktop that shows notifications. It prints what it's given, then presses it.
# dbus-run-session -- sh -c 'python3 rust/device/test/desktop.py & sleep 1; states remind'
from gi.repository import Gio, GLib
N = 'org.freedesktop.Notifications'
XML = f'''<node><interface name="{N}"><method name="GetServerInformation"><arg type="s" direction="out"/><arg type="s" direction="out"/><arg type="s" direction="out"/><arg type="s" direction="out"/></method>
<method name="Notify"><arg type="s" direction="in"/><arg type="u" direction="in"/><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="as" direction="in"/><arg type="a{{sv}}" direction="in"/><arg type="i" direction="in"/><arg type="u" direction="out"/></method>
<signal name="ActionInvoked"><arg type="u"/><arg type="s"/></signal><signal name="NotificationClosed"><arg type="u"/><arg type="u"/></signal></interface></node>'''
def called(bus, sender, path, iface, name, args, call):
    if name == 'GetServerInformation': return call.return_value(GLib.Variant('(ssss)', ('stand-in', 'Kakueki', '1', '1.2')))
    print('shown', args.unpack(), flush=True); call.return_value(GLib.Variant('(u)', (7,)))
    # First somebody else's, which mustn't count, then ours.
    GLib.timeout_add(300, lambda: bus.emit_signal(None, path, N, 'ActionInvoked', GLib.Variant('(us)', (6, 'default'))) and False); GLib.timeout_add(900, lambda: bus.emit_signal(None, path, N, 'ActionInvoked', GLib.Variant('(us)', (7, 'default'))) and False)
Gio.bus_own_name(Gio.BusType.SESSION, N, 0, lambda bus, _: bus.register_object('/org/freedesktop/Notifications', Gio.DBusNodeInfo.new_for_xml(XML).interfaces[0], called, None, None), None, None); GLib.timeout_add_seconds(15, lambda: loop.quit()); loop = GLib.MainLoop(); loop.run()
