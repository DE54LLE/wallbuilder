import React from "react";
function downloadText(filename: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
export function ExportPanel({ payload, filenameBase }: { payload: unknown; filenameBase: string; }) {
  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="title">Export</div>
        <div className="badge">Outputs</div>
      </div>
      <div className="panelBody">
        <div className="btnRow">
          <button className="primary" onClick={() => downloadText(`${filenameBase}.json`, JSON.stringify(payload, null, 2), "application/json")}>Download JSON</button>
          <button onClick={() => downloadText(`${filenameBase}.txt`, JSON.stringify(payload, null, 2), "text/plain")}>Download TXT</button>
        </div>
        <div className="notice">CSV/PDF can be added next. JSON includes the cabinet mix + placement coordinates.</div>
      </div>
    </div>
  );
}
