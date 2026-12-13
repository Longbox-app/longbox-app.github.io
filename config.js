/* Zugang zu Supabase für Konten und Abgleich zwischen Geräten.
   Longbox nutzt dasselbe Projekt wie armoire und Lumi: ein Konto für alle drei Apps.
   Der "publishable"-Schlüssel darf öffentlich sein (den geheimen Schlüssel NIE hier eintragen). */
window.LONGBOX_CONFIG = {
  supabaseUrl: "https://oguqbnggfoddmdeeyiym.supabase.co",
  supabaseKey: "sb_publishable_xGv7DkVj8iMQCAKCqBOlTQ_C_7VxcWp",
  // Impressum für die Datenschutzseite (dieselben Angaben wie bei armoire und Lumi)
  legal: {
    name: "Marvin Rohoff",
    strasse: "Alte Haselünner Straße 10",
    ort: "49808 Lingen",
    mail: "armoire303@yahoo.com"
  }
};
