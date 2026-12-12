import * as vscode from 'vscode';
import { normalizeIcon } from '../../src/index.ts';
export function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('iconfit.normalize', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor)
        return vscode.window.showInformationMessage('Open an SVG file or select SVG markup first.');
      try {
        const raw = editor.selection.isEmpty
          ? editor.document.getText()
          : editor.document.getText(editor.selection);
        const config = vscode.workspace.getConfiguration('iconfit', editor.document.uri);
        const options = {
          size: config.get('size', 24),
          padding: config.get('padding', 2),
          strokeWidth: config.get('strokeWidth', 0) || undefined,
          colorMode: config.get('currentColor') ? 'currentColor' : 'preserve',
        };
        const { svg, warnings } = normalizeIcon(raw, options);
        const result = await vscode.workspace.openTextDocument({ language: 'xml', content: svg });
        await vscode.window.showTextDocument(result, {
          viewColumn: vscode.ViewColumn.Beside,
          preview: false,
        });
        if (warnings.length) void vscode.window.showWarningMessage(warnings.join(' '));
      } catch (e) {
        void vscode.window.showErrorMessage('Iconfit · ' + e.message);
      }
    }),
  );
}
