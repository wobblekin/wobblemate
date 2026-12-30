import Gio from 'gi://Gio';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const FACE = `<node><interface name="dev.wobblemate.Pointer"><method name="Read">
<arg type="i" direction="out" name="x"/><arg type="i" direction="out" name="y"/>
<arg type="u" direction="out" name="buttons"/><arg type="d" direction="out" name="wide"/>
</method></interface></node>`;

/** Answers one question on the session bus: where is the pointer, and which buttons are down? */
export default class Pointer extends Extension {
  enable() {
    this._face = Gio.DBusExportedObject.wrapJSObject(FACE, this);
    this._face.export(Gio.DBus.session, '/dev/wobblemate/Pointer');
  }
  disable() {
    this._face?.unexport();
    this._face = null;
  }
  Read() {
    const [x, y, buttons] = global.get_pointer();
    return [x, y, buttons, global.stage.width];
  }
}
