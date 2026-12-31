/* Único JS mínimo de toda la app Blazor Server:
   1) Interop de Leaflet / OpenStreetMap
   2) window.print() para exportar PDF
   3) Descarga local de CSV / JSON */

window.luminariaInterop = {
  _map: null,
  _layers: { zonas: null, catastro: null, alertas: null },

  initOrUpdateMap: function (elementId, zonas, postes, showZonas, showCatastro, showAlertas, focusLat, focusLon, focusZoom) {
    const el = document.getElementById(elementId);
    if (!el) return false;
    if (!window.L) {
      el.innerHTML = '<div style="padding:24px;color:#334155;"><strong>Leaflet / OpenStreetMap no cargó (sin internet).</strong> La tabla inferior y el simulador en C# siguen funcionando completos.</div>';
      return false;
    }

    if (this._map && this._map._container !== el) {
      this._map.remove();
      this._map = null;
    }

    if (!this._map) {
      const map = window.L.map(el).setView([-20.34, -70.15], 11);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(map);
      this._map = map;
      this._layers.zonas = window.L.layerGroup().addTo(map);
      this._layers.catastro = window.L.layerGroup().addTo(map);
      this._layers.alertas = window.L.layerGroup().addTo(map);
    }

    this._layers.zonas.clearLayers();
    this._layers.catastro.clearLayers();
    this._layers.alertas.clearLayers();

    if (showZonas && Array.isArray(zonas)) {
      zonas.forEach((z) => {
        window.L.circle([z.lat, z.lon], {
          radius: z.radius,
          color: z.color,
          fillColor: z.color,
          fillOpacity: 0.12,
          weight: 1.5,
          dashArray: "4 4"
        })
          .bindPopup(`<strong>${esc(z.nombre)}</strong><br/>Población est.: ${esc(z.poblacionTexto)} hab.<br/>${esc(z.nota)}`)
          .addTo(this._layers.zonas);
      });
    }

    if (Array.isArray(postes)) {
      postes.forEach((p) => {
        if (showAlertas && p.hasCrit) {
          window.L.circleMarker([p.lat, p.lon], {
            radius: 16,
            color: "#ef4444",
            fillColor: "#ef4444",
            fillOpacity: 0.18,
            weight: 2
          }).addTo(this._layers.alertas);
        }

        if (showCatastro) {
          const jLat = p.duplicadoDe ? p.lat + 0.00018 : p.lat;
          const jLon = p.duplicadoDe ? p.lon + 0.00022 : p.lon;
          const popup = `
            <div style="font-size:12px;line-height:1.45;min-width:215px;">
              <strong>${esc(p.posteId)}</strong>${p.duplicadoDe ? ' <span style="color:#b91c1c;">(DUP)</span>' : ""}<br/>
              <span>${esc(p.direccion)}</span><br/>
              <hr style="margin:6px 0;border:0;border-top:1px solid #e2e8f0;"/>
              Tecnología: <strong>${esc(p.subtipo)}</strong><br/>
              Propiedad: <strong>${esc(p.propiedad)}</strong><br/>
              Pot. catastro / cobro: <strong>${p.potenciaCatastroW}W / ${p.potenciaCobradaRefW}W</strong><br/>
              TE-2: <strong>${esc(p.te2Folio)}</strong> · D.S. 1/2022: <strong>${esc(p.cumpleDs1)}</strong><br/>
              Estado: <strong>${esc(p.estadoOperativo)}</strong><br/>
              Energía teór.: <strong>${esc(p.kwhTeorTexto)} kWh/mes</strong> (${esc(p.energiaTeorTexto)})
              ${p.alertasResumen ? `<div style="margin-top:6px;color:#b91c1c;"><strong>Alertas:</strong> ${esc(p.alertasResumen)}</div>` : ""}
            </div>`;
          window.L.circleMarker([jLat, jLon], {
            radius: 8,
            color: "#ffffff",
            weight: 2,
            fillColor: p.color,
            fillOpacity: 0.96
          })
            .bindPopup(popup)
            .addTo(this._layers.catastro);
        }
      });
    }

    if (typeof focusLat === "number" && typeof focusLon === "number" && typeof focusZoom === "number") {
      this._map.setView([focusLat, focusLon], focusZoom);
    }

    setTimeout(() => { if (this._map) this._map.invalidateSize(); }, 40);
    return true;
  },

  fitView: function (lat, lon, zoom) {
    if (this._map) this._map.setView([lat, lon], zoom);
  },

  printPage: function () {
    window.print();
  },

  downloadFile: function (filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
};

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
