// Third-party pieces of the OPPC desktop, bundled into one classic script
// (the WebView loads pages from file://, where module scripts are blocked).
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { EditorView, basicSetup } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
window.Vendor = { Terminal, FitAddon, EditorView, basicSetup, EditorState, Compartment, keymap, indentWithTab, python, oneDark };
