// Sfatul zilei: sfaturi generale despre bani (gestionare, economisire, datorii, obiceiuri, tendințe).
// Fără cifre inventate: doar reguli de bun-simț și calcule pe care le poți verifica.
export const TIPS = [
  ['Plătește-te pe tine primul.', 'În ziua salariului, mută întâi suma pentru economii. Ce rămâne e bugetul lunii, nu invers.', 'economii'],
  ['Fondul de urgență vine primul.', 'Înainte de investiții, strânge cheltuielile pe 3–6 luni într-un cont separat. Te scapă de datorii când apare o surpriză.', 'economii'],
  ['Regula 50/30/20.', 'Jumătate din venit pe nevoi, 30% pe dorințe, 20% pus deoparte. E un punct de plecare, nu o lege.', 'buget'],
  ['Abonamentele mici se adună.', '5 abonamente de 40 lei fac 2.400 lei pe an. Verifică-le o dată pe trimestru și oprește ce nu mai folosești.', 'abonamente'],
  ['Regula celor 24 de ore.', 'Pentru orice cumpărătură neplanificată mai mare, așteaptă o zi. Dacă a doua zi încă o vrei, ia-o liniștit.', 'obiceiuri'],
  ['Cafeaua de zi cu zi, pe un an.', '15 lei pe zi, în zilele lucrătoare, înseamnă cam 3.900 lei pe an. Nu trebuie s-o tai, doar s-o alegi conștient.', 'obiceiuri'],
  ['Automatizează ce poți.', 'Un transfer automat spre economii în ziua salariului bate orice promisiune făcută la sfârșit de lună.', 'economii'],
  ['Datoriile scumpe, primele.', 'Dacă ai mai multe datorii, plătește în plus la cea cu dobânda cea mai mare. La celelalte, minimul.', 'datorii'],
  ['Cardul de credit nu e venit.', 'Folosește-l doar pentru ce ai deja banii și achită tot în perioada de grație, ca să nu plătești dobândă.', 'datorii'],
  ['Lista de cumpărături te protejează.', 'La supermarket fără listă cumperi după cum arată raftul. Cu listă, după ce ai nevoie.', 'obiceiuri'],
  ['Nu merge la cumpărături flămând.', 'Pare banc, dar foamea împinge coșul spre gustări și produse scumpe gata făcute.', 'obiceiuri'],
  ['Prețul pe kilogram contează.', 'Compară prețul pe kg sau pe litru, nu pe pachet. Ambalajul mare nu e mereu mai ieftin.', 'cumpărături'],
  ['Inflația mănâncă banii ținuți la saltea.', 'Banii care stau degeaba pierd din putere în fiecare an. Pentru ce nu-ți trebuie curând, caută un depozit sau titluri de stat.', 'tendințe'],
  ['Titlurile de stat sunt accesibile.', 'În România poți cumpăra titluri de stat cu sume mici, direct din aplicația băncii. Citește condițiile de răscumpărare înainte.', 'tendințe'],
  ['Diversifică, nu ghici.', 'Nimeni nu știe ce acțiune urcă mâine. Fondurile pe indici împart riscul pe multe companii deodată.', 'investiții'],
  ['Investițiile sunt pe termen lung.', 'Bani de care ai nevoie în 1–2 ani nu se pun la bursă. Pentru bursă, gândește în ani buni.', 'investiții'],
  ['Comisioanele contează mult în timp.', 'Un comision de 2% pe an pare mic, dar pe 20 de ani mănâncă o parte serioasă din câștig. Verifică-l mereu.', 'investiții'],
  ['Dobânda compusă lucrează pentru tine.', 'Câștigul care rămâne investit produce la rândul lui câștig. Cu cât începi mai devreme, cu atât contează mai puțin cât pui.', 'investiții'],
  ['Atenție la „îmbogățire rapidă”.', 'Randament mare garantat și presiune să intri acum sunt semnele clasice ale unei țepe. Banii reali cresc încet.', 'siguranță'],
  ['Nu da codurile nimănui.', 'Banca nu-ți cere niciodată codul de pe SMS sau PIN-ul la telefon. Cine îl cere, e țeapă.', 'siguranță'],
  ['Un obiectiv cu termen se atinge mai des.', '„Vreau să strâng bani” e vag. „2.000 lei pentru interfață audio până în iunie” e un plan.', 'obiective'],
  ['Împarte obiectivul mare în luni.', 'Suma împărțită la numărul de luni îți spune cât să pui deoparte. Dacă nu încape, mută termenul, nu renunța.', 'obiective'],
  ['Banii neprevăzuți au și ei un plan.', 'Un bonus sau un cadou: pune o parte deoparte, o parte pe obiective și abia apoi răsfăță-te.', 'economii'],
  ['Cheltuielile anuale, pe luni.', 'Asigurarea, revizia, cadourile de sărbători: împarte-le la 12 și pune lunar deoparte, ca să nu te prindă nepregătit.', 'buget'],
  ['Ziua de după salariu e cea mai periculoasă.', 'Contul plin dă senzația că ai mult. Uită-te cât îți rămâne pe zi, nu cât ai în cont.', 'obiceiuri'],
  ['Notează pe loc, nu seara.', 'O cheltuială trecută imediat durează 5 secunde. Seara, jumătate le-ai uitat.', 'obiceiuri'],
  ['Revizuiește luna în 10 minute.', 'La final de lună uită-te la top 3 categorii. Una singură de ajustat e suficient pentru luna următoare.', 'buget'],
  ['Livrările costă mai mult decât crezi.', 'Taxa de livrare, bacșișul și prețurile mai mari din aplicații se adună. Compară o lună cu luna fără.', 'obiceiuri'],
  ['Ieșirile în oraș, cu buget.', 'Stabilește înainte cât cheltui în seara asta. E mai ușor să te oprești când știi limita.', 'obiceiuri'],
  ['Cumpărăturile mari, în reduceri reale.', 'Urmărește prețul câteva săptămâni înainte de Black Friday. Unele „reduceri” vin după scumpiri.', 'cumpărături'],
  ['Cumpără calitate pentru ce folosești zilnic.', 'Pantofii, patul, unealta de lucru: un produs bun care ține ani iese mai ieftin decât trei ieftine.', 'cumpărături'],
  ['Vinde ce nu mai folosești.', 'Haine, gadgeturi, cărți: ce stă în dulap pot fi bani pentru un obiectiv.', 'economii'],
  ['Negociază facturile o dată pe an.', 'Internetul, telefonul, asigurarea: întreabă de oferte noi. De multe ori clienții vechi plătesc mai mult.', 'abonamente'],
  ['Ofertele „gratuit o lună” devin plăți.', 'Când te abonezi la o probă gratuită, pune-ți imediat un memento cu o zi înainte să expire.', 'abonamente'],
  ['Banii în comun, reguli clare.', 'Când împarți cheltuieli de casă, stabiliți dinainte ce e comun și ce nu. Previne discuții, nu doar datorii.', 'casă'],
  ['Pentru casă, o listă comună.', 'O listă de cumpărături comună evită dublurile: nu mai cumpărați amândoi detergent în aceeași săptămână.', 'casă'],
  ['Împrumuturile la prieteni, în scris.', 'Chiar și un mesaj cu suma și data e mai bun decât nimic. Prietenia rezistă mai bine cu claritate.', 'datorii'],
  ['Nu împrumuta ce nu-ți permiți să pierzi.', 'Dacă dai bani cuiva, gândește-te dacă ai fi ok să nu-i mai vezi. Dacă nu, mai bine refuzi politicos.', 'datorii'],
  ['Pensia începe acum.', 'Pilonul III sau un cont de investiții pe termen lung: sume mici începute devreme cântăresc mult la final.', 'tendințe'],
  ['Plățile cu cardul se simt mai puțin.', 'Banii digitali „dor” mai puțin decât cei cash. De aceea ajută să vezi zilnic cât ai cheltuit.', 'obiceiuri'],
  ['Cash-back-ul nu e economie.', 'Ce primești înapoi e bun doar dacă oricum ai fi cumpărat. Altfel e un motiv în plus să cheltui.', 'cumpărături'],
  ['Cumpără acum, plătește mai târziu.', 'Ratele fără dobândă sunt comode, dar mai multe deodată îți blochează bugetul lunilor următoare.', 'tendințe'],
  ['Mâncarea gătită acasă e cea mai mare economie zilnică.', 'O porție gătită costă de obicei de câteva ori mai puțin decât una comandată. Gătește dublu și ai și prânz.', 'obiceiuri'],
  ['Transportul, recalculat.', 'Adună lunar benzina, parcarea și reviziile. Uneori abonamentul la transport plus un taxi ocazional iese mai ieftin.', 'buget'],
  ['Un buget nu e o pedeapsă.', 'E doar un plan pentru banii tăi. Include în el și bani pentru plăceri, altfel nu-l ții.', 'buget'],
  ['Compară-te cu tine, nu cu alții.', 'Contează dacă luna asta e mai bună decât luna trecută, nu ce postează alții.', 'obiceiuri'],
  ['Banii pentru hobby, separați.', 'Un plafon lunar pentru hobby te lasă să te bucuri fără vină și fără să ciupești din economii.', 'buget'],
  ['Viciile, la vedere.', 'Țigările și alcoolul trecute separat îți arată costul real pe lună și pe an. Simplul fapt că le vezi ajută.', 'obiceiuri'],
  ['Cumpărăturile din plictiseală.', 'Dacă deschizi aplicațiile de shopping când te plictisești, șterge cardul salvat. Un pas în plus taie impulsul.', 'obiceiuri'],
  ['Păstrează bonurile importante.', 'Pentru garanții și retururi, păstrează bonul (sau poza lui) pentru electronice și electrocasnice.', 'cumpărături'],
  ['Asigurarea locuinței e ieftină față de risc.', 'O asigurare facultativă costă puțin pe lună față de ce acoperă la o inundație sau un incendiu.', 'siguranță'],
  ['Prima regulă a economisirii: să existe un cont separat.', 'Banii de economii ținuți în același cont cu cheltuielile se cheltuie. Mută-i, chiar și în aceeași bancă.', 'economii'],
  ['Începe cu puțin, dar începe.', 'Și 50 de lei pe lună puși deoparte construiesc obiceiul. Suma o crești mai târziu.', 'economii'],
  ['Recompensează-te când atingi un obiectiv.', 'O mică bucurie la final face următorul obiectiv mai ușor de dus.', 'obiective'],
  ['Majorarea de salariu, jumătate pusă deoparte.', 'Când câștigi mai mult, crește-ți economiile înainte să crească stilul de viață.', 'economii'],
  ['Inflația stilului de viață.', 'Cheltuielile urcă discret odată cu venitul. Verifică din când în când dacă te bucuri de ele sau doar s-au adunat.', 'tendințe'],
  ['Cumpărăturile second-hand sunt în trend.', 'Haine, mobilă, electronice recondiționate: aceeași funcție, preț mai mic, mai puțină risipă.', 'tendințe'],
  ['Plățile instant fac totul mai rapid.', 'Banii pleacă acum în câteva secunde. Verifică de două ori destinatarul înainte să apeși „Trimite”.', 'siguranță'],
  ['Citește extrasul o dată pe lună.', 'Plăți dublate, abonamente uitate, comisioane: le prinzi doar dacă te uiți.', 'buget'],
  ['Ce măsori, controlezi.', 'Simplul fapt că îți notezi cheltuielile schimbă felul în care cheltui. Ești deja pe drumul bun.', 'obiceiuri']
];

// Același sfat toată ziua, altul în fiecare zi (ordine amestecată fix, ca să nu vină pe teme la rând)
export function tipOfDay(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date - start) / 86400000) + date.getFullYear() * 7;
  const i = (day * 37) % TIPS.length;
  const [title, body, tag] = TIPS[i];
  return { title, body, tag, index: i };
}
