/**
 * footballApi.js
 * WC 2026 Fantasy — Football API service layer
 */

const API_BASE = "https://v3.football.api-sports.io";
const API_KEY  = "d31d98ba599ff751870ff4cf7d8427a0";
const WC_LEAGUE = 1;
const WC_SEASON = 2026;

const HEADERS = {
  "x-apisports-key": API_KEY,
};

async function apiFetch(path, params = {}) {
  const url = new URL(`${API_BASE}${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(String(k), String(v)));
  const res = await fetch(url.toString(), { headers: HEADERS });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  const json = await res.json();
  return json.response ?? [];
}

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

const FLAG_MAP = {
  "Argentina":"🇦🇷","Australia":"🇦🇺","Belgium":"🇧🇪","Brazil":"🇧🇷",
  "Cameroon":"🇨🇲","Canada":"🇨🇦","Chile":"🇨🇱","Colombia":"🇨🇴",
  "Costa Rica":"🇨🇷","Croatia":"🇭🇷","Denmark":"🇩🇰","Ecuador":"🇪🇨",
  "Egypt":"🇪🇬","England":"🏴","France":"🇫🇷","Germany":"🇩🇪",
  "Ghana":"🇬🇭","Honduras":"🇭🇳","Hungary":"🇭🇺","Iran":"🇮🇷",
  "Italy":"🇮🇹","Jamaica":"🇯🇲","Japan":"🇯🇵","Mexico":"🇲🇽",
  "Morocco":"🇲🇦","Netherlands":"🇳🇱","New Zealand":"🇳🇿","Nigeria":"🇳🇬",
  "Panama":"🇵🇦","Paraguay":"🇵🇾","Peru":"🇵🇪","Poland":"🇵🇱",
  "Portugal":"🇵🇹","Qatar":"🇶🇦","Saudi Arabia":"🇸🇦","Senegal":"🇸🇳",
  "Serbia":"🇷🇸","Slovenia":"🇸🇮","South Korea":"🇰🇷","Spain":"🇪🇸",
  "Switzerland":"🇨🇭","Tunisia":"🇹🇳","Turkey":"🇹🇷","Ukraine":"🇺🇦",
  "United States":"🇺🇸","Uruguay":"🇺🇾","Venezuela":"🇻🇪","Wales":"🏴",
  "USA":"🇺🇸","South Africa":"🇿🇦","Austria":"🇦🇹","Czech Republic":"🇨🇿",
  "Greece":"🇬🇷","Romania":"🇷🇴","Scotland":"🏴","Slovakia":"🇸🇰",
  "Algeria":"🇩🇿","Bolivia":"🇧🇴","Ivory Coast":"🇨🇮","Iraq":"🇮🇶",
  "Norway":"🇳🇴","Sweden":"🇸🇪","Bosnia and Herzegovina":"🇧🇦",
  "Curazao":"🇨🇼","Cape Verde":"🇨🇻","Jordan":"🇯🇴","DR Congo":"🇨🇩",
  "Uzbekistan":"🇺🇿","New Caledonia":"🇳🇨","Cuba":"🇨🇺","Guatemala":"🇬🇹",
  "El Salvador":"🇸🇻","Trinidad and Tobago":"🇹🇹","Indonesia":"🇮🇩",
  "Haiti":"🇭🇹",
};

function flagFor(country) {
  if (!country) return "🏳️";
  return FLAG_MAP[country] || "🏳️";
}

function normalisePos(apiPos) {
  if (!apiPos) return "MID";
  const p = String(apiPos).toUpperCase().trim();
  if (p === "GK" || p === "G") return "GK";
  if (p === "DEF" || p === "DF" || p === "D") return "DEF";
  if (p === "MID" || p === "MF" || p === "M") return "MID";
  if (p === "FWD" || p === "FW" || p === "F") return "FWD";
  const lo = p.toLowerCase();
  if (lo.includes("goal")) return "GK";
  if (lo.includes("defend")) return "DEF";
  if (lo.includes("mid")) return "MID";
  if (lo.includes("attack") || lo.includes("forward") || lo.includes("winger")) return "FWD";
  return "MID";
}

const WC2026_SQUADS = {
  "Argentina": { flag: "🇦🇷", players: [
    ["Emiliano Martinez","GK"],["Juan Musso","GK"],["Geronimo Rulli","GK"],
    ["Nahuel Molina","DEF"],["Gonzalo Montiel","DEF"],["Cristian Romero","DEF"],
    ["Nicolas Otamendi","DEF"],["Lisandro Martinez","DEF"],["Nicolas Tagliafico","DEF"],
    ["Leonardo Balerdi","DEF"],["Facundo Medina","DEF"],
    ["Rodrigo De Paul","MID"],["Leandro Paredes","MID"],["Alexis Mac Allister","MID"],
    ["Enzo Fernandez","MID"],["Giovani Lo Celso","MID"],["Exequiel Palacios","MID"],
    ["Valentin Barco","MID"],
    ["Lionel Messi","FWD"],["Lautaro Martinez","FWD"],["Julian Alvarez","FWD"],
    ["Nicolas Gonzalez","FWD"],["Thiago Almada","FWD"],["Giuliano Simeone","FWD"],
    ["Nico Paz","FWD"],["Jose Manuel Lopez","FWD"],
  ]},
  "France": { flag: "🇫🇷", players: [
    ["Mike Maignan","GK"],["Brice Samba","GK"],["Robin Risser","GK"],
    ["Jules Kounde","DEF"],["Dayot Upamecano","DEF"],["William Saliba","DEF"],
    ["Ibrahima Konate","DEF"],["Theo Hernandez","DEF"],["Lucas Hernandez","DEF"],
    ["Lucas Digne","DEF"],["Malo Gusto","DEF"],["Maxence Lacroix","DEF"],
    ["N'Golo Kante","MID"],["Aurelien Tchouameni","MID"],["Adrien Rabiot","MID"],
    ["Manu Kone","MID"],["Warren Zaire-Emery","MID"],
    ["Kylian Mbappe","FWD"],["Ousmane Dembele","FWD"],["Marcus Thuram","FWD"],
    ["Michael Olise","FWD"],["Bradley Barcola","FWD"],["Desire Doue","FWD"],
    ["Jean-Philippe Mateta","FWD"],["Rayan Cherki","FWD"],["Maghnes Akliouche","FWD"],
  ]},
  "England": { flag: "🏴", players: [
    ["Jordan Pickford","GK"],["Dean Henderson","GK"],["James Trafford","GK"],
    ["John Stones","DEF"],["Marc Guehi","DEF"],["Reece James","DEF"],
    ["Ezri Konsa","DEF"],["Dan Burn","DEF"],["Tino Livramento","DEF"],
    ["Djed Spence","DEF"],["Nico O'Reilly","DEF"],["Jarell Quansah","DEF"],
    ["Jordan Henderson","MID"],["Declan Rice","MID"],["Jude Bellingham","MID"],
    ["Morgan Rogers","MID"],["Kobbie Mainoo","MID"],["Elliot Anderson","MID"],
    ["Harry Kane","FWD"],["Marcus Rashford","FWD"],["Bukayo Saka","FWD"],
    ["Ollie Watkins","FWD"],["Anthony Gordon","FWD"],["Eberechi Eze","FWD"],
    ["Noni Madueke","FWD"],["Ivan Toney","FWD"],
  ]},
  "Brazil": { flag: "🇧🇷", players: [
    ["Alisson","GK"],["Weverton","GK"],["Ederson","GK"],
    ["Marquinhos","DEF"],["Gabriel Magalhaes","DEF"],["Bremer","DEF"],
    ["Alex Sandro","DEF"],["Danilo Luiz","DEF"],["Roger Ibanez","DEF"],
    ["Ederson Def","DEF"],["Douglas Santos","DEF"],["Leo Pereira","DEF"],
    ["Casemiro","MID"],["Bruno Guimaraes","MID"],["Lucas Paqueta","MID"],
    ["Fabinho","MID"],["Danilo Santos","MID"],["Raphinha","MID"],["Neymar","MID"],
    ["Vinicius Junior","FWD"],["Luiz Henrique","FWD"],["Matheus Cunha","FWD"],
    ["Gabriel Martinelli","FWD"],["Igor Thiago","FWD"],["Endrick","FWD"],["Rayan","FWD"],
  ]},
  "Spain": { flag: "🇪🇸", players: [
    ["David Raya","GK"],["Unai Simon","GK"],["Joan Garcia","GK"],
    ["Dani Carvajal","DEF"],["Aymeric Laporte","DEF"],["Pau Cubarsi","DEF"],
    ["Eric Garcia","DEF"],["Marc Cucurella","DEF"],["Alex Grimaldo","DEF"],
    ["Pedro Porro","DEF"],["Marcos Llorente","DEF"],["Marc Pubill","DEF"],
    ["Rodri","MID"],["Pedri","MID"],["Gavi","MID"],["Fabian Ruiz","MID"],
    ["Mikel Merino","MID"],["Martin Zubimendi","MID"],["Alex Baena","MID"],
    ["Lamine Yamal","FWD"],["Nico Williams","FWD"],["Dani Olmo","FWD"],
    ["Ferran Torres","FWD"],["Mikel Oyarzabal","FWD"],["Yeremy Pino","FWD"],
    ["Borja Iglesias","FWD"],
  ]},
  "Germany": { flag: "🇩🇪", players: [
    ["Manuel Neuer","GK"],["Oliver Baumann","GK"],["Alexander Nubel","GK"],
    ["Antonio Rudiger","DEF"],["Jonathan Tah","DEF"],["Nico Schlotterbeck","DEF"],
    ["Waldemar Anton","DEF"],["David Raum","DEF"],["Malick Thiaw","DEF"],
    ["Nathaniel Brown","DEF"],
    ["Joshua Kimmich","MID"],["Leon Goretzka","MID"],["Jamal Musiala","MID"],
    ["Florian Wirtz","MID"],["Leroy Sane","MID"],["Aleksandar Pavlovic","MID"],
    ["Pascal Gross","MID"],["Angelo Stiller","MID"],["Felix Nmecha","MID"],
    ["Nadiem Amiri","MID"],["Jamie Leweling","MID"],["Assan Ouedraogo","MID"],
    ["Kai Havertz","FWD"],["Nick Woltemade","FWD"],["Maximilian Beier","FWD"],
    ["Deniz Undav","FWD"],
  ]},
  "Portugal": { flag: "🇵🇹", players: [
    ["Diogo Costa","GK"],["Jose Sa","GK"],["Rui Silva","GK"],
    ["Ruben Dias","DEF"],["Joao Cancelo","DEF"],["Nelson Semedo","DEF"],
    ["Nuno Mendes","DEF"],["Diogo Dalot","DEF"],["Goncalo Inacio","DEF"],
    ["Matheus Nunes","DEF"],["Renato Veiga","DEF"],["Tomas Araujo","DEF"],
    ["Bernardo Silva","MID"],["Bruno Fernandes","MID"],["Ruben Neves","MID"],
    ["Vitinha","MID"],["Joao Neves","MID"],["Samu Costa","MID"],
    ["Cristiano Ronaldo","FWD"],["Joao Felix","FWD"],["Rafael Leao","FWD"],
    ["Goncalo Guedes","FWD"],["Goncalo Ramos","FWD"],["Pedro Neto","FWD"],
    ["Francisco Trincao","FWD"],["Francisco Conceicao","FWD"],
  ]},
  "Netherlands": { flag: "🇳🇱", players: [
    ["Bart Verbruggen","GK"],["Mark Flekken","GK"],["Robin Roefs","GK"],
    ["Virgil van Dijk","DEF"],["Denzel Dumfries","DEF"],["Nathan Ake","DEF"],
    ["Lutsharel Geertruida","DEF"],["Micky van de Ven","DEF"],["Mats Wieffer","DEF"],
    ["Jan Paul van Hecke","DEF"],["Jorrel Hato","DEF"],
    ["Frenkie de Jong","MID"],["Marten de Roon","MID"],["Tijjani Reijnders","MID"],
    ["Teun Koopmeiners","MID"],["Ryan Gravenberch","MID"],["Justin Kluivert","MID"],
    ["Quinten Timber","MID"],["Guus Til","MID"],
    ["Memphis Depay","FWD"],["Wout Weghorst","FWD"],["Donyell Malen","FWD"],
    ["Cody Gakpo","FWD"],["Noa Lang","FWD"],["Brian Brobbey","FWD"],
    ["Crysencio Summerville","FWD"],
  ]},
  "Belgium": { flag: "🇧🇪", players: [
    ["Thibaut Courtois","GK"],["Senne Lammens","GK"],["Mike Penders","GK"],
    ["Thomas Meunier","DEF"],["Timothy Castagne","DEF"],["Arthur Theate","DEF"],
    ["Zeno Debast","DEF"],["Maxim De Cuyper","DEF"],["Brandon Mechele","DEF"],
    ["Koni De Winter","DEF"],["Joaquin Seys","DEF"],["Nathan Ngoy","DEF"],
    ["Axel Witsel","MID"],["Kevin De Bruyne","MID"],["Youri Tielemans","MID"],
    ["Hans Vanaken","MID"],["Amadou Onana","MID"],["Nicolas Raskin","MID"],
    ["Romelu Lukaku","FWD"],["Leandro Trossard","FWD"],["Jeremy Doku","FWD"],
    ["Dodi Lukebakio","FWD"],["Charles De Ketelaere","FWD"],
    ["Alexis Saelemaekers","FWD"],["Diego Moreira","FWD"],["Matias Fernandez-Pardo","FWD"],
  ]},
  "Croatia": { flag: "🇭🇷", players: [
    ["Dominik Livakovic","GK"],["Dominik Kotarski","GK"],["Ivor Pandur","GK"],
    ["Josko Gvardiol","DEF"],["Duje Caleta-Car","DEF"],["Josip Sutalo","DEF"],
    ["Josip Stanisic","DEF"],["Marin Pongracio","DEF"],["Martin Erlic","DEF"],
    ["Luka Vuskovic","DEF"],
    ["Luka Modric","MID"],["Mateo Kovacic","MID"],["Mario Pasalic","MID"],
    ["Nikola Vlasic","MID"],["Luka Sucic","MID"],["Martin Baturina","MID"],
    ["Kristijan Jakic","MID"],["Petar Sucic","MID"],["Nikola Moro","MID"],
    ["Toni Fruk","MID"],
    ["Ivan Perisic","FWD"],["Andrej Kramaric","FWD"],["Ante Budimir","FWD"],
    ["Marco Pasalic","FWD"],["Petar Musa","FWD"],["Igor Matanovic","FWD"],
  ]},
  "Morocco": { flag: "🇲🇦", players: [
    ["Yassine Bounou","GK"],["Munir Mohamedi","GK"],["Ahmed Reda Tagnaouti","GK"],
    ["Achraf Hakimi","DEF"],["Nayef Aguerd","DEF"],["Noussair Mazraoui","DEF"],
    ["Youssef Belammari","DEF"],["Anass Salah-Eddine","DEF"],["Chadi Riad","DEF"],
    ["Issa Diop","DEF"],["Zakaria El Ouahdi","DEF"],["Redouane Halhal","DEF"],
    ["Sofyan Amrabat","MID"],["Azzedine Ounahi","MID"],["Bilal El Khannouss","MID"],
    ["Ismael Saibari","MID"],["Neil El Aynaoui","MID"],["Samir El Mourabet","MID"],
    ["Ayyoub Bouaddi","MID"],
    ["Ayoub El Kaabi","FWD"],["Soufiane Rahimi","FWD"],["Abde Ezzalzouli","FWD"],
    ["Brahim Diaz","FWD"],["Chemsdine Talbi","FWD"],["Gessime Yassine","FWD"],
    ["Ayoube Amaimouni","FWD"],
  ]},
  "Japan": { flag: "🇯🇵", players: [
    ["Zion Suzuki","GK"],["Keisuke Osako","GK"],["Tomoki Hayakawa","GK"],
    ["Yukinari Sugawara","DEF"],["Shogo Taniguchi","DEF"],["Ko Itakura","DEF"],
    ["Yuto Nagatomo","DEF"],["Tsuyoshi Watanabe","DEF"],["Hiroki Ito","DEF"],
    ["Takehiro Tomiyasu","DEF"],["Ayumu Seko","DEF"],["Junnosuke Suzuki","DEF"],
    ["Wataru Endo","MID"],["Ao Tanaka","MID"],["Takefusa Kubo","MID"],
    ["Ritsu Doan","MID"],["Keito Nakamura","MID"],["Junya Ito","MID"],
    ["Daichi Kamada","MID"],["Kaishu Sano","MID"],
    ["Daizen Maeda","FWD"],["Ayase Ueda","FWD"],["Koki Ogawa","FWD"],
    ["Yuito Suzuki","FWD"],["Keisuke Goto","FWD"],["Kento Shiogai","FWD"],
  ]},
  "South Korea": { flag: "🇰🇷", players: [
    ["Kim Seung-gyu","GK"],["Jo Hyeon-woo","GK"],["Song Bum-keun","GK"],
    ["Kim Min-jae","DEF"],["Kim Moon-hwan","DEF"],["Seol Young-woo","DEF"],
    ["Lee Tae-seok","DEF"],["Park Jin-seob","DEF"],["Kim Tae-hyeon","DEF"],
    ["Lee Han-beom","DEF"],["Jens Castrop","DEF"],["Lee Ki-hyuk","DEF"],["Cho Wi-je","DEF"],
    ["Lee Jae-sung","MID"],["Hwang Hee-chan","MID"],["Hwang In-beom","MID"],
    ["Lee Kang-in","MID"],["Paik Seung-ho","MID"],["Kim Jin-gyu","MID"],
    ["Lee Dong-gyeong","MID"],["Bae Jun-ho","MID"],["Eom Ji-sung","MID"],
    ["Yang Hyun-jun","MID"],
    ["Son Heung-min","FWD"],["Cho Gue-sung","FWD"],["Oh Hyeon-gyu","FWD"],
  ]},
  "USA": { flag: "🇺🇸", players: [
    ["Matt Turner","GK"],["Matt Freese","GK"],["Chris Brady","GK"],
    ["Sergino Dest","DEF"],["Chris Richards","DEF"],["Antonee Robinson","DEF"],
    ["Auston Trusty","DEF"],["Miles Robinson","DEF"],["Tim Ream","DEF"],
    ["Mark McKenzie","DEF"],["Joe Scally","DEF"],["Alex Freeman","DEF"],
    ["Maximilian Arfsten","DEF"],
    ["Tyler Adams","MID"],["Giovanni Reyna","MID"],["Weston McKennie","MID"],
    ["Sebastian Berhalter","MID"],["Cristian Roldan","MID"],["Malik Tillman","MID"],
    ["Folarin Balogun","FWD"],["Christian Pulisic","FWD"],["Brenden Aaronson","FWD"],
    ["Ricardo Pepi","FWD"],["Timothy Weah","FWD"],["Haji Wright","FWD"],
    ["Alejandro Zendejas","FWD"],
  ]},
  "Mexico": { flag: "🇲🇽", players: [
    ["Guillermo Ochoa","GK"],["Raul Rangel","GK"],["Carlos Acevedo","GK"],
    ["Jesus Gallardo","DEF"],["Cesar Montes","DEF"],["Jorge Sanchez","DEF"],
    ["Johan Vasquez","DEF"],["Israel Reyes","DEF"],["Mateo Chavez","DEF"],
    ["Edson Alvarez","MID"],["Orbelin Pineda","MID"],["Luis Romo","MID"],
    ["Obed Vargas","MID"],["Brian Gutierrez","MID"],["Erik Lira","MID"],
    ["Gilberto Mora","MID"],["Cesar Huerta","MID"],["Alvaro Fidalgo","MID"],
    ["Luis Chavez","MID"],
    ["Roberto Alvarado","FWD"],["Alexis Vega","FWD"],["Julian Quinones","FWD"],
    ["Santiago Gimenez","FWD"],["Guillermo Martinez","FWD"],["Armando Gonzalez","FWD"],
    ["Raul Jimenez","FWD"],
  ]},
  "Canada": { flag: "🇨🇦", players: [
    ["Dayne St. Clair","GK"],["Maxime Crepeau","GK"],["Owen Goodman","GK"],
    ["Alphonso Davies","DEF"],["Alistair Johnston","DEF"],["Luc de Fougerolles","DEF"],
    ["Alfie Jones","DEF"],["Joel Waterman","DEF"],["Derek Cornelius","DEF"],
    ["Moise Bombito","DEF"],["Richie Laryea","DEF"],["Niko Sigur","DEF"],
    ["Stephen Eustaquio","MID"],["Ismael Kone","MID"],["Mathieu Choiniere","MID"],
    ["Liam Millar","MID"],["Jacob Shaffelburg","MID"],["Ali Ahmed","MID"],
    ["Jonathan Osorio","MID"],["Nathan Saliba","MID"],
    ["Jonathan David","FWD"],["Cyle Larin","FWD"],["Tani Oluwaseyi","FWD"],
    ["Tajon Buchanan","FWD"],["Promise David","FWD"],
  ]},
  "Colombia": { flag: "🇨🇴", players: [
    ["David Ospina","GK"],["Camilo Vargas","GK"],["Alvaro Montero","GK"],
    ["Davinson Sanchez","DEF"],["Santiago Arias","DEF"],["Yerry Mina","DEF"],
    ["Daniel Munoz","DEF"],["Johan Mojica","DEF"],["Jhon Lucumi","DEF"],
    ["Deiver Machado","DEF"],["Willer Ditta","DEF"],
    ["James Rodriguez","MID"],["Jefferson Lerma","MID"],["Juan Fernando Quintero","MID"],
    ["Jhon Arias","MID"],["Richard Rios","MID"],["Kevin Castano","MID"],
    ["Jorge Carrascal","MID"],["Jaminton Campaz","MID"],["Juan Portilla","MID"],
    ["Gustavo Puerta","MID"],
    ["Luis Diaz","FWD"],["Jhon Cordoba","FWD"],["Luis Suarez","FWD"],
    ["Cucho Hernandez","FWD"],["Andres Gomez","FWD"],
  ]},
  "Uruguay": { flag: "🇺🇾", players: [
    ["Fernando Muslera","GK"],["Sergio Rochet","GK"],["Santiago Mele","GK"],
    ["Jose Maria Gimenez","DEF"],["Matias Vina","DEF"],["Mathias Olivera","DEF"],
    ["Guillermo Varela","DEF"],["Ronald Araujo","DEF"],["Sebastian Caceres","DEF"],
    ["Joaquin Piquerez","DEF"],["Santiago Bueno","DEF"],
    ["Rodrigo Bentancur","MID"],["Federico Valverde","MID"],["Giorgian de Arrascaeta","MID"],
    ["Facundo Pellistri","MID"],["Manuel Ugarte","MID"],["Nicolas de la Cruz","MID"],
    ["Brian Rodriguez","MID"],["Maximiliano Araujo","MID"],["Agustin Canobbio","MID"],
    ["Emiliano Martinez Mid","MID"],["Rodrigo Zalazar","MID"],["Juan Manuel Sanabria","MID"],
    ["Darwin Nunez","FWD"],["Federico Vinas","FWD"],["Rodrigo Aguirre","FWD"],
  ]},
  "Ecuador": { flag: "🇪🇨", players: [
    ["Hernan Galindez","GK"],["Moises Ramirez","GK"],["Gonzalo Valle","GK"],
    ["Felix Torres","DEF"],["Piero Hincapie","DEF"],["Joel Ordonez","DEF"],
    ["Willian Pacho","DEF"],["Pervis Estupinan","DEF"],["Angelo Preciado","DEF"],
    ["Jackson Porozo","DEF"],
    ["Jordy Alcivar","MID"],["Denil Castillo","MID"],["John Yeboah","MID"],
    ["Kendry Paez","MID"],["Moises Caicedo","MID"],["Alan Minda","MID"],
    ["Pedro Vite","MID"],["Alan Franco","MID"],["Yaimar Medina","MID"],
    ["Gonzalo Plata","MID"],
    ["Enner Valencia","FWD"],["Kevin Rodriguez","FWD"],["Anthony Valencia","FWD"],
    ["Jordy Caicedo","FWD"],["Nilson Angulo","FWD"],["Jeremy Arevalo","FWD"],
  ]},
  "Paraguay": { flag: "🇵🇾", players: [
    ["Gatito Fernandez","GK"],["Orlando Gill","GK"],["Gaston Olveira","GK"],
    ["Gustavo Gomez","DEF"],["Junior Alonso","DEF"],["Fabian Balbuena","DEF"],
    ["Omar Alderete","DEF"],["Juan Jose Caceres","DEF"],["Gustavo Velazquez","DEF"],
    ["Jose Canale","DEF"],["Alexandro Maidana","DEF"],
    ["Miguel Almiron","MID"],["Kaku","MID"],["Andres Cubas","MID"],
    ["Ramon Sosa","MID"],["Diego Gomez","MID"],["Damian Bobadilla","MID"],
    ["Braian Ojeda","MID"],["Matias Galarza","MID"],["Mauricio","MID"],
    ["Antonio Sanabria","FWD"],["Julio Enciso","FWD"],["Gabriel Avalos","FWD"],
    ["Alex Arce","FWD"],["Isidro Pitta","FWD"],["Gustavo Caballero","FWD"],
  ]},
  "Switzerland": { flag: "🇨🇭", players: [
    ["Gregor Kobel","GK"],["Yvon Mvogo","GK"],["Marvin Keller","GK"],
    ["Manuel Akanji","DEF"],["Nico Elvedi","DEF"],["Ricardo Rodriguez","DEF"],
    ["Silvan Widmer","DEF"],["Miro Muheim","DEF"],["Eray Comert","DEF"],
    ["Aurele Amenda","DEF"],["Luca Jaquez","DEF"],
    ["Granit Xhaka","MID"],["Remo Freuler","MID"],["Denis Zakaria","MID"],
    ["Djibril Sow","MID"],["Michel Aebischer","MID"],["Fabian Rieder","MID"],
    ["Christian Fassnacht","MID"],["Ardon Jashari","MID"],["Johan Manzambi","MID"],
    ["Breel Embolo","FWD"],["Dan Ndoye","FWD"],["Ruben Vargas","FWD"],
    ["Noah Okafor","FWD"],["Zeki Amdouni","FWD"],["Cedric Itten","FWD"],
  ]},
  "Austria": { flag: "🇦🇹", players: [
    ["Alexander Schlager","GK"],["Florian Wiegele","GK"],["Patrick Pentz","GK"],
    ["David Alaba","DEF"],["Kevin Danso","DEF"],["Philipp Lienhart","DEF"],
    ["Stefan Posch","DEF"],["Phillipp Mwene","DEF"],["Marco Friedl","DEF"],
    ["David Affengruber","DEF"],["Alexander Prass","DEF"],["Michael Svoboda","DEF"],
    ["Marcel Sabitzer","MID"],["Xaver Schlager","MID"],["Nicolas Seiwald","MID"],
    ["Florian Grillitsch","MID"],["Konrad Laimer","MID"],["Romano Schmid","MID"],
    ["Christoph Baumgartner","MID"],["Patrick Wimmer","MID"],
    ["Carney Chukwuemeka","MID"],["Alessandro Schopf","MID"],["Paul Wanner","MID"],
    ["Marko Arnautovic","FWD"],["Michael Gregoritsch","FWD"],["Sasa Kalajdzic","FWD"],
  ]},
  "Sweden": { flag: "🇸🇪", players: [
    ["Jacob Widell Zetterstrom","GK"],["Viktor Johansson","GK"],["Kristoffer Nordfeldt","GK"],
    ["Victor Lindelof","DEF"],["Isak Hien","DEF"],["Gustaf Lagerbielke","DEF"],
    ["Gabriel Gudmundsson","DEF"],["Daniel Svensson","DEF"],["Hjalmar Ekdal","DEF"],
    ["Carl Starfelt","DEF"],["Herman Johansson","DEF"],["Elliot Stroud","DEF"],
    ["Viktor Gyokeres","FWD"],["Alexander Isak","FWD"],["Anthony Elanga","FWD"],
    ["Ken Sema","FWD"],["Benjamin Nygren","FWD"],["Alexander Bernhardsson","FWD"],
    ["Gustaf Nilsson","FWD"],["Taha Ali","FWD"],
    ["Lucas Bergvall","MID"],["Jesper Karlstrom","MID"],["Mattias Svanberg","MID"],
    ["Yasin Ayari","MID"],["Besfort Zeneli","MID"],["Eric Smith","MID"],
  ]},
  "Norway": { flag: "🇳🇴", players: [
    ["Orjan Nyland","GK"],["Egil Selvik","GK"],["Sander Tangvik","GK"],
    ["Leo Ostigard","DEF"],["Kristoffer Ajer","DEF"],["Marcus Holmgren Pedersen","DEF"],
    ["Fredrik Andre Bjorkan","DEF"],["Torbjorn Heggem","DEF"],
    ["David Moller Wolfe","DEF"],["Sondre Langas","DEF"],
    ["Henrik Falchener","DEF"],["Julian Ryerson","DEF"],
    ["Martin Odegaard","MID"],["Sander Berge","MID"],["Patrick Berg","MID"],
    ["Morten Thorsby","MID"],["Fredrik Aursnes","MID"],["Kristian Thorstvedt","MID"],
    ["Antonio Nusa","MID"],["Andreas Schjelderup","MID"],["Oscar Bobb","MID"],
    ["Jens Petter Hauge","MID"],["Thelo Aasgaard","MID"],
    ["Erling Haaland","FWD"],["Alexander Sorloth","FWD"],["Jorgen Strand Larsen","FWD"],
  ]},
  "Scotland": { flag: "🏴", players: [
    ["Craig Gordon","GK"],["Angus Gunn","GK"],["Liam Kelly","GK"],
    ["Andy Robertson","DEF"],["Grant Hanley","DEF"],["Kieran Tierney","DEF"],
    ["Scott McKenna","DEF"],["Jack Hendry","DEF"],["Nathan Patterson","DEF"],
    ["Anthony Ralston","DEF"],["John Souttar","DEF"],["Aaron Hickey","DEF"],
    ["Dominic Hyam","DEF"],
    ["John McGinn","MID"],["Scott McTominay","MID"],["Ryan Christie","MID"],
    ["Kenny McLean","MID"],["Lewis Ferguson","MID"],["Ben Gannon-Doak","MID"],
    ["Findlay Curtis","MID"],["Tyler Fletcher","MID"],
    ["Lyndon Dykes","FWD"],["Che Adams","FWD"],["Lawrence Shankland","FWD"],
    ["George Hirst","FWD"],["Ross Stewart","FWD"],
  ]},
  "Turkey": { flag: "🇹🇷", players: [
    ["Ugurcan Cakir","GK"],["Mert Gunok","GK"],["Altay Bayindir","GK"],
    ["Merih Demiral","DEF"],["Zeki Celik","DEF"],["Caglar Soyuncu","DEF"],
    ["Mert Muldur","DEF"],["Ferdi Kadioglu","DEF"],["Ozan Kabak","DEF"],
    ["Abdulkerim Bardakci","DEF"],["Eren Elmali","DEF"],["Samet Akaydin","DEF"],
    ["Hakan Calhanoglu","MID"],["Kaan Ayhan","MID"],["Orkun Kokcu","MID"],
    ["Ismail Yuksek","MID"],["Salih Ozcan","MID"],
    ["Kerem Akturkoglu","FWD"],["Irfan Can Kahveci","FWD"],["Baris Alper Yilmaz","FWD"],
    ["Arda Guler","FWD"],["Kenan Yildiz","FWD"],["Yunus Akgun","FWD"],
    ["Oguz Aydin","FWD"],["Deniz Gul","FWD"],["Can Uzun","FWD"],
  ]},
  "Senegal": { flag: "🇸🇳", players: [
    ["Edouard Mendy","GK"],["Mory Diaw","GK"],["Yehvann Diouf","GK"],
    ["Kalidou Koulibaly","DEF"],["Krepin Diatta","DEF"],["Moussa Niakhate","DEF"],
    ["Ismail Jakobs","DEF"],["Abdoulaye Seck","DEF"],["El Hadji Malick Diouf","DEF"],
    ["Mamadou Sarr","DEF"],["Antoine Mendy","DEF"],["Ilay Camara","DEF"],
    ["Moustapha Mbow","DEF"],
    ["Idrissa Gueye","MID"],["Pape Gueye","MID"],["Pape Matar Sarr","MID"],
    ["Lamine Camara","MID"],["Pathe Ciss","MID"],["Habib Diarra","MID"],
    ["Bara Sapoko Ndiaye","MID"],
    ["Sadio Mane","FWD"],["Ismaila Sarr","FWD"],["Iliman Ndiaye","FWD"],
    ["Nicolas Jackson","FWD"],["Bamba Dieng","FWD"],["Cherif Ndiaye","FWD"],
    ["Ibrahim Mbaye","FWD"],["Assane Diao","FWD"],
  ]},
  "Algeria": { flag: "🇩🇿", players: [
    ["Luca Zidane","GK"],["Oussama Benbot","GK"],["Melvin Mastil","GK"],
    ["Aissa Mandi","DEF"],["Ramy Bensebaini","DEF"],["Mohamed Amine Tougai","DEF"],
    ["Rayan Ait-Nouri","DEF"],["Jaouen Hadjam","DEF"],["Rafik Belghali","DEF"],
    ["Zineddine Belaid","DEF"],["Achref Abada","DEF"],["Samir Chergui","DEF"],
    ["Nabil Bentaleb","MID"],["Ramiz Zerrouki","MID"],["Hicham Boudaoui","MID"],
    ["Fares Chaibi","MID"],["Houssem Aouar","MID"],["Ibrahim Maza","MID"],
    ["Yacine Titraoui","MID"],
    ["Riyad Mahrez","FWD"],["Mohamed Amoura","FWD"],["Amine Gouiri","FWD"],
    ["Anis Hadj Moussa","FWD"],["Adil Boulbina","FWD"],["Nadhir Benbouali","FWD"],
    ["Fares Ghedjemis","FWD"],
  ]},
  "Egypt": { flag: "🇪🇬", players: [
    ["Mohamed El Shenawy","GK"],["Mostafa Shobeir","GK"],["Mohamed Alaa","GK"],
    ["El Mahdy Soliman","GK"],
    ["Hamdy Fathy","DEF"],["Ramy Rabia","DEF"],["Mohamed Hany","DEF"],
    ["Ahmed Fatouh","DEF"],["Mohamed Abdelmonem","DEF"],["Yasser Ibrahim","DEF"],
    ["Hossam Abdelmaguid","DEF"],["Karim Hafez","DEF"],["Tarek Alaa","DEF"],
    ["Marwan Attia","MID"],["Emam Ashour","MID"],["Mohanad Lasheen","MID"],
    ["Mahmoud Saber","MID"],["Nabil Emad","MID"],["Mostafa Ziko","MID"],
    ["Mohamed Salah","FWD"],["Trezeguet","FWD"],["Zizo","FWD"],
    ["Omar Marmoush","FWD"],["Ibrahim Adel","FWD"],["Haissem Hassan","FWD"],
    ["Hamza Abdelkarim","FWD"],
  ]},
  "South Africa": { flag: "🇿🇦", players: [
    ["Ronwen Williams","GK"],["Ricardo Goss","GK"],["Sipho Chaine","GK"],
    ["Aubrey Modiba","DEF"],["Khuliso Mudau","DEF"],["Nkosinathi Sibisi","DEF"],
    ["Mbekezeli Mbokazi","DEF"],["Ime Okon","DEF"],["Samukele Kabini","DEF"],
    ["Khulumani Ndamane","DEF"],["Thabang Matuludi","DEF"],
    ["Kamogelo Sebelebele","DEF"],["Bradley Cross","DEF"],["Olwethu Makhanya","DEF"],
    ["Teboho Mokoena","MID"],["Sphephelo Sithole","MID"],["Thalente Mbatha","MID"],
    ["Jayden Adams","MID"],
    ["Themba Zwane","FWD"],["Lyle Foster","FWD"],["Evidence Makgopa","FWD"],
    ["Oswin Appollis","FWD"],["Iqraam Rayners","FWD"],["Relebohile Mofokeng","FWD"],
    ["Thapelo Maseko","FWD"],["Tshepang Moremi","FWD"],
  ]},
  "Iran": { flag: "🇮🇷", players: [
    ["Alireza Beiranvand","GK"],["Payam Niazmand","GK"],["Hossein Hosseini","GK"],
    ["Ehsan Hajsafi","DEF"],["Milad Mohammadi","DEF"],["Ramin Rezaeian","DEF"],
    ["Hossein Kanaanizadegan","DEF"],["Shojae Khalilzadeh","DEF"],
    ["Saleh Hardani","DEF"],["Ali Nemati","DEF"],["Danial Eiri","DEF"],
    ["Alireza Jahanbakhsh","MID"],["Saeid Ezatolahi","MID"],["Saman Ghoddos","MID"],
    ["Mehdi Torabi","MID"],["Rouzbeh Cheshmi","MID"],["Mohammad Mohebi","MID"],
    ["Mehdi Ghayedi","MID"],["Mohammad Ghorbani","MID"],["Aria Yousefi","MID"],
    ["Amirmohammad Razzaghinia","MID"],
    ["Mehdi Taremi","FWD"],["Shahriyar Moghanlou","FWD"],
    ["Amirhossein Hosseinzadeh","FWD"],["Ali Alipour","FWD"],["Dennis Eckert","FWD"],
  ]},
  "Saudi Arabia": { flag: "🇸🇦", players: [
    ["Mohammed Al-Owais","GK"],["Nawaf Al-Aqidi","GK"],["Ahmed Al-Kassar","GK"],
    ["Saud Abdulhamid","DEF"],["Hassan Al-Tambakti","DEF"],["Abdulelah Al-Amri","DEF"],
    ["Nawaf Boushal","DEF"],["Ali Lajami","DEF"],["Ali Majrashi","DEF"],
    ["Hassan Kadesh","DEF"],["Moteb Al-Harbi","DEF"],["Jehad Thakri","DEF"],
    ["Mohammed Abu Al-Shamat","DEF"],
    ["Salem Al-Dawsari","MID"],["Mohamed Kanno","MID"],["Nasser Al-Dawsari","MID"],
    ["Abdullah Al-Khaibari","MID"],["Musab Al-Juwayr","MID"],["Ayman Yahya","MID"],
    ["Ziyad Al-Johani","MID"],["Sultan Mandash","MID"],["Alaa Al-Hejji","MID"],
    ["Firas Al-Buraikan","FWD"],["Saleh Al-Shehri","FWD"],
    ["Abdullah Al-Hamdan","FWD"],["Khalid Al-Ghannam","FWD"],
  ]},
  "Qatar": { flag: "🇶🇦", players: [
    ["Mahmud Abunada","GK"],["Salah Zakaria","GK"],["Meshaal Barsham","GK"],
    ["Pedro Miguel","DEF"],["Lucas Mendes","DEF"],["Issa Laye","DEF"],
    ["Homam Ahmed","DEF"],["Sultan Al-Brake","DEF"],["Boualem Khoukhi","DEF"],
    ["Ayoub Al-Oui","DEF"],["Al-Hashmi Al-Hussain","DEF"],
    ["Abdulaziz Hatem","MID"],["Karim Boudiaf","MID"],["Jassem Gaber","MID"],
    ["Assim Madibo","MID"],["Ahmed Fathy","MID"],["Mohamed Al-Mannai","MID"],
    ["Hassan Al-Haydos","FWD"],["Akram Afif","FWD"],["Ahmed Alaaeldin","FWD"],
    ["Mohammed Muntari","FWD"],["Edmilson Junior","FWD"],["Almoez Ali","FWD"],
    ["Yusuf Abdurisag","FWD"],["Ahmed Al-Ganehi","FWD"],["Tahsin Jamshid","FWD"],
  ]},
  "Australia": { flag: "🇦🇺", players: [
    ["Mathew Ryan","GK"],["Paul Izzo","GK"],["Patrick Beach","GK"],
    ["Milos Degenek","DEF"],["Alessandro Circati","DEF"],["Jacob Italiano","DEF"],
    ["Jordan Bos","DEF"],["Jason Geria","DEF"],["Aziz Behich","DEF"],
    ["Harry Souttar","DEF"],["Cameron Burgess","DEF"],
    ["Kai Trewin","DEF"],["Lucas Herrington","DEF"],
    ["Jackson Irvine","MID"],["Ajdin Hrustic","MID"],["Connor Metcalfe","MID"],
    ["Aiden O'Neill","MID"],["Cammy Devlin","MID"],["Paul Okon-Engstler","MID"],
    ["Mathew Leckie","FWD"],["Awer Mabil","FWD"],["Mohamed Toure","FWD"],
    ["Nestory Irankunda","FWD"],["Cristian Volpato","FWD"],["Nishan Velupillay","FWD"],
    ["Tete Yengi","FWD"],
  ]},
  "New Zealand": { flag: "🇳🇿", players: [
    ["Max Crocombe","GK"],["Alex Paulsen","GK"],["Michael Woud","GK"],
    ["Michael Boxall","DEF"],["Tim Payne","DEF"],["Francis de Vries","DEF"],
    ["Tyler Bindon","DEF"],["Liberato Cacace","DEF"],["Nando Pijnaker","DEF"],
    ["Finn Surman","DEF"],["Callan Elliot","DEF"],["Tommy Smith","DEF"],
    ["Joe Bell","MID"],["Matthew Garbett","MID"],["Marko Stamenic","MID"],
    ["Sarpreet Singh","MID"],["Elijah Just","MID"],["Alex Rufer","MID"],
    ["Ben Old","MID"],["Callum McCowatt","MID"],["Ryan Thomas","MID"],
    ["Lachlan Bayliss","MID"],
    ["Chris Wood","FWD"],["Kosta Barbarouses","FWD"],["Ben Waine","FWD"],
    ["Jesse Randall","FWD"],
  ]},
  "Tunisia": { flag: "🇹🇳", players: [
    ["Aymen Dahmen","GK"],["Sabri Ben Hessen","GK"],["Mouhib Chamakh","GK"],
    ["Montassar Talbi","DEF"],["Dylan Bronn","DEF"],["Ali Abdi","DEF"],
    ["Yan Valery","DEF"],["Mohamed Amine Ben Hamida","DEF"],["Moutaz Neffati","DEF"],
    ["Omar Rekik","DEF"],["Adem Arous","DEF"],["Raed Chikhaoui","DEF"],
    ["Ellyes Skhiri","MID"],["Hannibal Mejbri","MID"],["Anis Ben Slimane","MID"],
    ["Mortadha Ben Ouanes","MID"],["Ismael Gharbi","MID"],["Hadj Mahmoud","MID"],
    ["Rani Khedira","MID"],
    ["Elias Achouri","FWD"],["Firas Chaouat","FWD"],["Hazem Mastouri","FWD"],
    ["Elias Saad","FWD"],["Sebastian Tounekti","FWD"],["Khalil Ayari","FWD"],
    ["Rayan Elloumi","FWD"],
  ]},
  "Ivory Coast": { flag: "🇨🇮", players: [
    ["Yahia Fofana","GK"],["Alban Lafont","GK"],["Mohamed Kone","GK"],
    ["Ghislain Konan","DEF"],["Odilon Kossounou","DEF"],["Wilfried Singo","DEF"],
    ["Evan Ndicka","DEF"],["Emmanuel Agbadou","DEF"],["Guela Doue","DEF"],
    ["Ousmane Diomande","DEF"],["Christopher Operi","DEF"],
    ["Franck Kessie","MID"],["Jean Michael Seri","MID"],["Ibrahim Sangare","MID"],
    ["Seko Fofana","MID"],["Christ Inao Oulai","MID"],["Parfait Guiagon","MID"],
    ["Nicolas Pepe","FWD"],["Oumar Diakite","FWD"],["Simon Adingra","FWD"],
    ["Evann Guessand","FWD"],["Amad Diallo","FWD"],["Yan Diomande","FWD"],
    ["Bazoumana Toure","FWD"],["Elye Wahi","FWD"],["Ange-Yoan Bonny","FWD"],
  ]},
  "Ghana": { flag: "🇬🇭", players: [
    ["Lawrence Ati-Zigi","GK"],["Benjamin Asare","GK"],["Joseph Anang","GK"],
    ["Abdul Rahman Baba","DEF"],["Gideon Mensah","DEF"],["Alidu Seidu","DEF"],
    ["Jerome Opoku","DEF"],["Jonas Adjetey","DEF"],["Abdul Mumin","DEF"],
    ["Kojo Peprah Oppong","DEF"],["Derrick Luckassen","DEF"],["Marvin Senaya","DEF"],
    ["Thomas Partey","MID"],["Abdul Fatawu","MID"],["Elisha Owusu","MID"],
    ["Caleb Yirenkyi","MID"],["Kwasi Sibo","MID"],["Augustine Boakye","MID"],
    ["Jordan Ayew","FWD"],["Antoine Semenyo","FWD"],["Kamaldeen Sulemana","FWD"],
    ["Inaki Williams","FWD"],["Ernest Nuamah","FWD"],["Christopher Bonsu Baah","FWD"],
    ["Brandon Thomas-Asante","FWD"],["Prince Kwabena Adu","FWD"],
  ]},
  "Iraq": { flag: "🇮🇶", players: [
    ["Jalal Hassan","GK"],["Fahad Talib","GK"],["Ahmed Basil","GK"],
    ["Rebin Sulaka","DEF"],["Manaf Younis","DEF"],["Merchas Doski","DEF"],
    ["Zaid Tahseen","DEF"],["Frans Putros","DEF"],["Hussein Ali","DEF"],
    ["Ahmed Yahya","DEF"],["Mustafa Saadoon","DEF"],["Akam Hashim","DEF"],
    ["Ibrahim Bayesh","MID"],["Amir Al-Ammari","MID"],["Ali Jasim","MID"],
    ["Youssef Amyn","MID"],["Zidane Iqbal","MID"],["Marko Farji","MID"],
    ["Kevin Yakob","MID"],["Aimar Sher","MID"],["Zaid Ismail","MID"],
    ["Ahmed Qasem","MID"],
    ["Aymen Hussein","FWD"],["Mohanad Ali","FWD"],["Ali Al-Hamadi","FWD"],
    ["Ali Yousif","FWD"],
  ]},
  "Jordan": { flag: "🇯🇴", players: [
    ["Yazeed Abulaila","GK"],["Abdallah Al-Fakhouri","GK"],["Nour Bani Attiah","GK"],
    ["Ihsan Haddad","DEF"],["Yazan Al-Arab","DEF"],["Abdallah Nasib","DEF"],
    ["Saed Al-Rosan","DEF"],["Husam Abu Dahab","DEF"],["Mo Abualnadi","DEF"],
    ["Salim Obaid","DEF"],["Anas Badawi","DEF"],
    ["Rajaei Ayed","MID"],["Noor Al-Rawabdeh","MID"],["Ibrahim Sadeh","MID"],
    ["Mohammad Abu Hashish","MID"],["Nizar Al-Rashdan","MID"],
    ["Mohannad Abu Taha","MID"],["Amer Jamous","MID"],["Mohammad Al-Dawoud","MID"],
    ["Yousef Qashi","MID"],["Mohammad Taha","MID"],
    ["Musa Al-Taamari","FWD"],["Mahmoud Al-Mardi","FWD"],["Ali Olwan","FWD"],
    ["Mohammad Abu Zrayq","FWD"],["Odeh Al-Fakhouri","FWD"],
    ["Ibrahim Sabra","FWD"],["Ali Azaizeh","FWD"],
  ]},
  "Czech Republic": { flag: "🇨🇿", players: [
    ["Matej Kovar","GK"],["Jindrich Stanek","GK"],["Lukas Hornicek","GK"],
    ["Vladimir Coufal","DEF"],["Tomas Holes","DEF"],["Ladislav Krejci","DEF"],
    ["David Zima","DEF"],["Jaroslav Zeleny","DEF"],["David Jurasek","DEF"],
    ["David Doudera","DEF"],["Robin Hranac","DEF"],["Stepan Chaloupek","DEF"],
    ["Tomas Soucek","MID"],["Vladimir Darida","MID"],["Lukas Provod","MID"],
    ["Michal Sadilek","MID"],["Pavel Sulc","MID"],["Lukas Cerv","MID"],
    ["Hugo Sochurek","MID"],["Alexandr Sojka","MID"],["Denis Visinsky","MID"],
    ["Patrik Schick","FWD"],["Adam Hlozek","FWD"],["Jan Kuchta","FWD"],
    ["Mojmir Chytil","FWD"],["Tomas Chory","FWD"],
  ]},
  "Bosnia and Herzegovina": { flag: "🇧🇦", players: [
    ["Nikola Vasilj","GK"],["Martin Zlomislic","GK"],["Osman Hadzikic","GK"],
    ["Sead Kolasinac","DEF"],["Dennis Hadzikadunić","DEF"],["Amar Dedic","DEF"],
    ["Nikola Katic","DEF"],["Tarik Muharemovic","DEF"],["Nihad Mujakic","DEF"],
    ["Stjepan Radeljic","DEF"],["Nidal Celik","DEF"],
    ["Amir Hadziahmetovic","MID"],["Benjamin Tahirovic","MID"],["Armin Gigovic","MID"],
    ["Dzenis Burnic","MID"],["Ivan Basic","MID"],["Esmir Bajraktarevic","MID"],
    ["Amar Memic","MID"],["Ivan Sunjic","MID"],["Kerim Alajbegovic","MID"],
    ["Ermin Mahmic","MID"],
    ["Edin Dzeko","FWD"],["Ermedin Demirovic","FWD"],["Samed Bazdar","FWD"],
    ["Haris Tabakovic","FWD"],["Jovo Lukic","FWD"],
  ]},
  "Uzbekistan": { flag: "🇺🇿", players: [
    ["Utkir Yusupov","GK"],["Abduvohid Nematov","GK"],["Botirali Ergashev","GK"],
    ["Rustam Ashurmatov","DEF"],["Farrukh Sayfiev","DEF"],["Khojiakbar Alijonov","DEF"],
    ["Sherzod Nasrullaev","DEF"],["Umar Eshmurodov","DEF"],["Abdukodir Khusanov","DEF"],
    ["Abdulla Abdullaev","DEF"],["Bekhruz Karimov","DEF"],["Jakhongir Urozov","DEF"],
    ["Avazbek Ulmasaliev","DEF"],
    ["Otabek Shukurov","MID"],["Odiljon Hamrobekov","MID"],["Jamshid Iskanderov","MID"],
    ["Akmal Mozgovoy","MID"],["Azizjon Ganiev","MID"],["Jasurbek Jaloliddinov","MID"],
    ["Umarali Rakhmonaliev","MID"],["Sherzod Esanov","MID"],
    ["Eldor Shomurodov","FWD"],["Igor Sergeev","FWD"],["Jaloliddin Masharipov","FWD"],
    ["Oston Urunov","FWD"],["Dostonbek Khamdamov","FWD"],["Abbosbek Fayzullaev","FWD"],
    ["Azizbek Amonov","FWD"],["Ruslanbek Jiyanov","FWD"],["Sherzod Temirov","FWD"],
  ]},
  "Cape Verde": { flag: "🇨🇻", players: [
    ["Vozinha","GK"],["Marcio Rosa","GK"],["CJ dos Santos","GK"],
    ["Stopira","DEF"],["Roberto Lopes","DEF"],["Joao Paulo","DEF"],
    ["Diney","DEF"],["Logan Costa","DEF"],["Steven Moreira","DEF"],
    ["Wagner Pina","DEF"],["Sidny Lopes Cabral","DEF"],["Kelvin Pires","DEF"],
    ["Jamiro Monteiro","MID"],["Kevin Pina","MID"],["Deroy Duarte","MID"],
    ["Telmo Arcanjo","MID"],["Laros Duarte","MID"],["Yannick Semedo","MID"],
    ["Ryan Mendes","FWD"],["Garry Rodrigues","FWD"],["Willy Semedo","FWD"],
    ["Jovane Cabral","FWD"],["Gilson Benchimol","FWD"],["Dailon Livramento","FWD"],
    ["Helio Varela","FWD"],["Nuno da Costa","FWD"],
  ]},
  "Curazao": { flag: "🇨🇼", players: [
    ["Eloy Room","GK"],["Tyrick Bodak","GK"],["Trevor Doornbusch","GK"],
    ["Jurien Gaari","DEF"],["Roshon van Eijma","DEF"],["Sherel Floranus","DEF"],
    ["Armando Obispo","DEF"],["Joshua Brenet","DEF"],["Shurandy Sambo","DEF"],
    ["Riechedly Bazoer","DEF"],["Deveron Fonville","DEF"],
    ["Juninho Bacuna","MID"],["Leandro Bacuna","MID"],["Godfried Roemeratoe","MID"],
    ["Livano Comenencia","MID"],["Tyrese Noslin","MID"],["Kevin Felida","MID"],
    ["Ar'jany Martha","MID"],
    ["Jurgen Locadia","FWD"],["Jeremy Antonisse","FWD"],["Sontje Hansen","FWD"],
    ["Kenji Gorre","FWD"],["Jearl Margaritha","FWD"],["Brandley Kuwas","FWD"],
    ["Gervane Kastaneer","FWD"],["Tahith Chong","FWD"],
  ]},
  "Haiti": { flag: "🇭🇹", players: [
    ["Johny Placide","GK"],["Alexandre Pierre","GK"],["Josue Duverger","GK"],
    ["Ricardo Ade","DEF"],["Carlens Arcus","DEF"],["Martin Experience","DEF"],
    ["Jean-Kevin Duverne","DEF"],["Duke Lacroix","DEF"],["Wilguens Paugain","DEF"],
    ["Hannes Delcroix","DEF"],["Keeto Thermoncy","DEF"],
    ["Leverton Pierre","MID"],["Danley Jean Jacques","MID"],["Carl Sainte","MID"],
    ["Jean-Ricner Bellegarde","MID"],["Woodensky Pierre","MID"],
    ["Dominique Simon","MID"],
    ["Duckens Nazon","FWD"],["Frantzdy Pierrot","FWD"],["Derrick Etienne Jr.","FWD"],
    ["Louicius Deedson","FWD"],["Ruben Providence","FWD"],["Josue Casimir","FWD"],
    ["Yassin Fortune","FWD"],["Wilson Isidor","FWD"],["Lenny Joseph","FWD"],
  ]},
  "Panama": { flag: "🇵🇦", players: [
    ["Luis Mejia","GK"],["Orlando Mosquera","GK"],["Cesar Samudio","GK"],
    ["Eric Davis","DEF"],["Fidel Escobar","DEF"],["Michael Amir Murillo","DEF"],
    ["Roderick Miller","DEF"],["Andres Andrade","DEF"],["Cesar Blackman","DEF"],
    ["Jose Cordoba","DEF"],["Jiovany Ramos","DEF"],["Jorge Gutierrez","DEF"],
    ["Edgardo Farina","DEF"],
    ["Anibal Godoy","MID"],["Alberto Quintero","MID"],["Yoel Barcenas","MID"],
    ["Adalberto Carrasquilla","MID"],["Jose Luis Rodriguez","MID"],
    ["Cristian Martinez","MID"],["Cesar Yanis","MID"],["Carlos Harvey","MID"],
    ["Azarias Londono","MID"],
    ["Jose Fajardo","FWD"],["Ismael Diaz","FWD"],["Cecilio Waterman","FWD"],
    ["Tomas Rodriguez","FWD"],
  ]},
  "DR Congo": { flag: "🇨🇩", players: [
    ["Lionel Mpasi","GK"],["Timothy Fayulu","GK"],["Matthieu Epolo","GK"],
    ["Chancel Mbemba","DEF"],["Arthur Masuaku","DEF"],["Gedeon Kalulu","DEF"],
    ["Joris Kayembe","DEF"],["Dylan Batubinsika","DEF"],["Axel Tuanzebe","DEF"],
    ["Aaron Wan-Bissaka","DEF"],["Steve Kapuadi","DEF"],
    ["Samuel Moutoussamy","MID"],["Edo Kayembe","MID"],["Charles Pickel","MID"],
    ["Gael Kakuta","MID"],["Noah Sadiki","MID"],["Aaron Tshibola","MID"],
    ["Ngal'ayel Mukau","MID"],["Brian Cipenga","MID"],
    ["Cedric Bakambu","FWD"],["Meschak Elia","FWD"],["Theo Bongonda","FWD"],
    ["Fiston Mayele","FWD"],["Yoane Wissa","FWD"],["Nathanael Mbuku","FWD"],
    ["Simon Banza","FWD"],
  ]},
};

function buildHardcodedPlayers() {
  const result = {};
  let idx = 1;
  for (const [country, teamData] of Object.entries(WC2026_SQUADS)) {
    const flag = teamData.flag;
    const squad = teamData.players;
    for (const [name, posRaw] of squad) {
      const pos = normalisePos(posRaw);
      const id = `p_${idx++}`;
      result[id] = { id, name, country, flag, pos, rating: 5 };
    }
  }
  return result;
}

export async function fetchAllWCPlayers(onProgress) {
  onProgress?.("Loading WC 2026 squads...");
  const players = buildHardcodedPlayers();
  const teamCount = Object.keys(WC2026_SQUADS).length;
  const playerCount = Object.keys(players).length;
  onProgress?.(`Loaded ${playerCount} players from ${teamCount} teams`);
  return players;
}

const ROUND_NAMES = {
  1: "Group Stage - 1",
  2: "Group Stage - 2",
  3: "Group Stage - 3",
  4: "Round of 32",
  5: "Round of 16",
  6: "Quarter-finals",
  7: "Semi-finals",
  8: "Final",
};

const FINISHED_STATUSES = new Set(["FT","AET","PEN"]);
const LIVE_STATUSES = new Set(["1H","2H","HT","ET","BT","P","INT","LIVE"]);

export async function fetchRoundStats(roundId, players, onProgress) {
  const roundName = ROUND_NAMES[roundId] || `Group Stage - ${roundId}`;
  onProgress?.(`Fetching fixtures for ${roundName}...`);

  let fixtures = [];
  try {
    fixtures = await apiFetch("/fixtures", {
      league: WC_LEAGUE, season: WC_SEASON, round: roundName,
    });
  } catch(e) {
    throw new Error(`Fixture fetch failed for round ${roundId}: ${e.message}`);
  }

  if (roundId === 8) {
    try {
      const extra = await apiFetch("/fixtures", {
        league: WC_LEAGUE, season: WC_SEASON, round: "3rd Place Final",
      });
      fixtures = [...fixtures, ...extra];
    } catch(e) {
      console.warn("3rd place fetch failed", e);
    }
  }

  onProgress?.(`${fixtures.length} fixtures found. Fetching player stats...`);

  const statsMap = {};
  let done = 0;

  for (const fixture of fixtures) {
    const fid = fixture.fixture?.id;
    const status = fixture.fixture?.status?.short || "";

    if (!FINISHED_STATUSES.has(status) && !LIVE_STATUSES.has(status)) {
      done++;
      onProgress?.(`Skipped: ${fixture.teams?.home?.name} v ${fixture.teams?.away?.name}`);
      continue;
    }

    try {
      const playerStatsList = await apiFetch("/fixtures/players", { fixture: fid });

      for (const teamEntry of playerStatsList) {
        const playerTeamId = teamEntry.team?.id;
        const homeTeamId = fixture.teams?.home?.id;
        const homeGoals = fixture.goals?.home ?? 0;
        const awayGoals = fixture.goals?.away ?? 0;
        const goalsConceded = playerTeamId === homeTeamId ? awayGoals : homeGoals;

        for (const entry of (teamEntry.players || [])) {
          const apiId = entry.player?.id;
          if (!apiId) continue;
          const playerId = `p_${apiId}`;
          const s = entry.statistics?.[0] || {};
          const g = s.games || {};
          const gl = s.goals || {};
          const cd = s.cards || {};
          const sh = s.shots || {};
          const ps = s.passes || {};
          const tk = s.tackles || {};
          const pn = s.penalty || {};
          const key = `${playerId}_${roundId}`;

          statsMap[key] = {
            playerId, fixtureId: fid, roundId,
            mins: g.minutes || 0,
            goals: gl.total || 0,
            assists: gl.assists || 0,
            yc: cd.yellow || 0,
            rc: (cd.red || 0) + (cd.yellowred || 0),
            og: gl.owngoals || 0,
            saves: g.saves || 0,
            penSave: pn.saved || 0,
            winPen: pn.scored || 0,
            concPen: pn.missed || 0,
            cleanSheet: goalsConceded === 0,
            goalsConceded,
            shots: sh.on || 0,
            chances: ps.key_passes || 0,
            tackles: tk.total || 0,
            fkGoal: false,
          };

          if (players[playerId] && g.rating) {
            players[playerId].rating = parseFloat(g.rating) || 5;
          }
        }
      }
    } catch(e) {
      console.warn(`Stats failed for fixture ${fid}:`, e);
    }

    done++;
    onProgress?.(`Stats: ${done}/${fixtures.length} fixtures processed...`);
    await delay(100);
  }

  return statsMap;
}

export async function fetchLiveScores() {
  try {
    const data = await apiFetch("/fixtures", {
      league: WC_LEAGUE, season: WC_SEASON, live: "all",
    });
    return data.map(normaliseFixture);
  } catch(e) {
    console.warn("Live scores failed:", e);
    return [];
  }
}

export async function fetchTodayFixtures() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const data = await apiFetch("/fixtures", {
      league: WC_LEAGUE, season: WC_SEASON, date: today,
    });
    return data.map(normaliseFixture);
  } catch(e) {
    console.warn("Today fixtures failed:", e);
    return [];
  }
}

export async function fetchUpcomingFixtures(limit = 10) {
  try {
    const data = await apiFetch("/fixtures", {
      league: WC_LEAGUE, season: WC_SEASON, status: "NS", next: limit,
    });
    return data.map(normaliseFixture);
  } catch(e) {
    console.warn("Upcoming fixtures failed:", e);
    return [];
  }
}

function normaliseFixture(f) {
  const status = f.fixture?.status?.short || "";
  const isLive = LIVE_STATUSES.has(status);
  const isFinished = FINISHED_STATUSES.has(status);
  return {
    id: f.fixture?.id,
    kickoff: f.fixture?.date,
    home: f.teams?.home?.name || "?",
    away: f.teams?.away?.name || "?",
    homeFlag: flagFor(f.teams?.home?.name),
    awayFlag: flagFor(f.teams?.away?.name),
    homeGoals: (isLive || isFinished) ? (f.goals?.home ?? null) : null,
    awayGoals: (isLive || isFinished) ? (f.goals?.away ?? null) : null,
    isLive, isFinished,
    elapsed: f.fixture?.status?.elapsed || null,
    status,
    round: f.league?.round || "",
    venue: f.fixture?.venue?.name || "",
  };
}

export async function fetchTopScorers(limit = 8) {
  try {
    const data = await apiFetch("/players/topscorers", {
      league: WC_LEAGUE, season: WC_SEASON,
    });
    return data.slice(0, limit).map(entry => {
      const p = entry.player || {};
      const s = entry.statistics?.[0] || {};
      const teamName = s.team?.name || "Unknown";
      return {
        id: `p_${p.id}`,
        apiId: p.id,
        name: p.name || "Unknown",
        country: teamName,
        flag: flagFor(teamName),
        pos: normalisePos(s.games?.position),
        goals: s.goals?.total || 0,
        assists: s.goals?.assists || 0,
        apps: s.games?.appearences || 0,
      };
    });
  } catch(e) {
    console.warn("Top scorers failed:", e);
    return [];
  }
}