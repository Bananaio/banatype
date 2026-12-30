// Practice material, written for BanaType. Add a language by adding an entry with the same shape.
// `words` are lowercase so they work before Shift is taught; `names` need capitals.
const list = (text) => text.trim().split(/\s+/);

export const TEXTS = {
  en: {
    name: 'English',
    words: list(`
      a as ask dad sad lad fall all flask salad glad gas flag half hall hash dash lash shall flash glass ash had has
      a i he she we me us it is in on at to of or if so no do go be by my up an am and the for you are not but was his her him
      they this that with have from what when where who why how will your can said there each which their time about out many then
      them these some would make like into look two more write see number way could people than first water been call oil now find
      long down day did get come made may part over new sound take only little work know place year live back give most very after
      thing our just name good sentence man think say great help through much before line right too mean old any same tell boy follow
      came want show also around form three small set put end does another well large must big even such because turn here went men
      read need land different home move try kind hand picture again change off play spell air away animal house point page letter
      mother answer found study still learn should world high every near add food between own below country plant last school father
      keep tree never start city earth eye light thought head under story saw left few while along might close something seem next
      hard open example begin life always those both paper together got group often run important until children side feet car mile
      night walk white sea began grow took river four carry state once book hear stop without second later miss idea enough eat face
      watch far really almost let above girl sometimes mountain cut young talk soon list song being leave family body music color
      stand sun question fish area mark dog horse bird problem complete room knew since ever piece told usually friend easy heard
      order red door sure become top ship across today during short better best however low hour black product happen whole measure
      remember early wave reach listen wind rock space cover fast several hold himself toward five step morning pass vowel true
      hundred against pattern slow table north money map farm pull draw voice cold cry dark machine note wait plan figure star box
      noun field rest correct able pound done beauty drive stood contain front teach week final gave green quick develop ocean warm
      free minute strong special mind behind clear tail produce fact street inch multiply nothing course stay wheel full force blue
      object decide surface deep moon island foot busy test record boat common gold possible plane dry wonder laugh thousand ago ran
      check game shape yes hot brought heat snow tire bring distant fill east paint among grand ball yet drop heart present heavy
      dance engine position arm wide sail material size vary settle speak weight general ice matter circle pair include divide felt
      perhaps pick sudden count square reason length represent art subject region energy hunt bed brother egg ride cell believe
      fraction forest sit race window store summer train sleep prove leg exercise wall catch mount wish sky board joy winter written
      wild instrument kept glass grass cow job edge sign visit past soft fun bright gas weather month million bear finish happy hope
      flower clothes strange gone jump baby eight village meet root buy raise solve metal whether push seven paragraph third held
      hair describe cook floor either result burn hill safe cat century consider type law bit coast copy phrase silent tall sand
      soil roll temperature finger industry value fight lie beat excite natural view sense ear else quite broke case middle kill son
      lake moment scale loud spring observe child straight nation dictionary milk speed method pay age section dress cloud surprise
      quiet stone tiny climb cool design poor lot experiment bottom key iron single stick flat twenty skin smile crease hole trade
      jazz quiz zebra zero lazy crazy fuzzy maze prize frozen box fix mix six wax tax relax extra expert exact exit queen quote
      quality equal require banana yellow peel bunch ripe fruit monkey jungle keyboard typing finger thumb row skill habit rhythm`),
    names: list(`Anna Ben Clara David Emma Felix Grace Henry Iris Jack Kate Leo Mia Noah Olivia Paul Quinn Rosa Sam Tina Uma Victor
      Wendy Xavier Yara Zoe Berlin London Paris Rome Tokyo Cairo Lima Oslo Vienna Dublin Monday Tuesday Friday Sunday April June
      August October`),
    sentences: [
      'A calm hand types faster than a hurried one.',
      'Keep your eyes on the screen and trust your fingers.',
      'The kitchen smelled of coffee, toast and ripe bananas.',
      'She packed a small bag, locked the door and walked to the station.',
      'Good habits grow slowly, but they last a long time.',
      'My neighbour plays the violin every evening around seven.',
      'We took the wrong bus and found the best bakery in town.',
      'Rest your fingers on the home row whenever you pause.',
      'The old map showed a river that nobody could find.',
      'Did you remember to water the plants on the balcony?',
      'Quick brown foxes rarely jump over lazy dogs in real life.',
      'He wrote the letter twice, then decided to call instead.',
      'Rain tapped on the window while the cat slept on my keyboard.',
      'It is easier to fix a small mistake than to hide it.',
      'The train left at noon, so we ate lunch on the platform.',
      'Every expert was once a beginner who kept going.',
      'Our garden has two apple trees and one very bold squirrel.',
      'Please bring a warm jacket, because the nights get cold.',
      'They built a raft out of barrels and crossed the lake.',
      'What would you do with an extra hour every day?',
      'The museum was quiet except for the ticking of a clock.',
      'Five wizards juggled boxes of jam and quartz for the crowd.',
      'A short walk can solve a problem that an hour at the desk cannot.',
      'I like my tea strong, my books long and my mornings slow.',
      'The baker opens at six, and the first loaves are gone by seven.',
      'Speed comes by itself once every key feels familiar.',
      'Someone left a yellow umbrella on the last train home.',
      'We counted the stars until the clouds came back.',
      'The lighthouse keeper waved, and the ferry answered with its horn.',
      'Learning something new is a gift you give your future self.',
      'Jack quietly moved six dozen boxes past the frozen creek.',
      'The recipe says one spoon of sugar, but I always use two.',
    ],
  },
  de: {
    name: 'Deutsch',
    words: list(`
      als das falls lag da ja als lass fass gas glas half las sah hat das all kalk
      der die das und in zu den mit von sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat dass sie nach
      wird bei einer um am sind noch wie einem über einen so zum war haben nur oder aber vor zur bis mehr durch man sein wurde sei
      hatte kann gegen vom können schon wenn habe seine ihre dann unter wir soll ich eines es jahr zwei jetzt immer wieder keine
      uns heute weil doch dort hier alle viel ohne sehr selbst müssen ganz gut etwas drei machen gehen kommen sehen wissen denken
      geben nehmen finden bleiben liegen heißen stehen lassen sagen fragen spielen lernen schreiben lesen hören laufen fahren essen
      trinken schlafen kaufen bringen halten zeigen führen sprechen leben arbeiten glauben brauchen folgen setzen helfen bekommen
      öffnen schließen warten tragen suchen treffen lieben zählen üben tippen klein groß neu alt lang kurz hoch tief schnell langsam
      warm kalt heiß süß leise laut hell dunkel schön früh spät leicht schwer richtig falsch wichtig möglich einfach freundlich
      ruhig müde fröhlich gelb grün blau rot weiß schwarz braun grau bunt vier fünf sechs sieben acht neun zehn elf zwölf hundert
      oben unten links rechts vorne hinten innen außen draußen drüben zurück während zwischen neben gegenüber deshalb trotzdem
      vielleicht natürlich plötzlich endlich manchmal gestern morgen bald nie oft selten gern lieber besser beste nächste letzte
      jeder jede jedes dieser diese dieses mein dein kein beide einige wenige andere genug fast etwa ungefähr zusammen allein
      weiter wieder dafür darüber damit davon dazu außerdem quer bequem extra fix jung jubeln quaken mixen boxen zart ganz jetzt
      kurz schmutzig witzig glücklich gemütlich köstlich nützlich ändern fällt hält läuft schläft trägt wächst zählt größe größer
      größte könnte möchte würde müsste hätte wäre dürfen mögen fühlen kühl süßer fließen gießen genießen grüßen stoßen`),
    names: list(`Anna Ben Clara David Emma Felix Greta Hannes Ida Jonas Klara Lukas Mia Noah Otto Paula Quirin Rosa Stefan Tina
      Ulrich Vera Wilma Xaver Yvonne Zoe Berlin Hamburg Köln Wien Zürich Haus Garten Baum Wasser Buch Straße Schule Freund Morgen
      Abend Sommer Winter Banane Tastatur Finger Übung Äpfel Öl`),
    sentences: [
      'Eine ruhige Hand tippt schneller als eine hastige.',
      'Schau auf den Bildschirm und vertraue deinen Fingern.',
      'In der Küche roch es nach Kaffee, Toast und reifen Bananen.',
      'Sie packte eine kleine Tasche und ging zum Bahnhof.',
      'Gute Gewohnheiten wachsen langsam, aber sie bleiben lange.',
      'Mein Nachbar spielt jeden Abend gegen sieben Geige.',
      'Wir nahmen den falschen Bus und fanden die beste Bäckerei der Stadt.',
      'Lege deine Finger in jeder Pause auf die Grundreihe.',
      'Die alte Karte zeigte einen Fluss, den niemand finden konnte.',
      'Hast du daran gedacht, die Pflanzen auf dem Balkon zu gießen?',
      'Er schrieb den Brief zweimal und rief dann doch lieber an.',
      'Der Regen klopfte ans Fenster, während die Katze auf der Tastatur schlief.',
      'Einen kleinen Fehler zu beheben ist leichter, als ihn zu verstecken.',
      'Der Zug fuhr mittags ab, also aßen wir auf dem Bahnsteig.',
      'Jeder Meister war einmal ein Anfänger, der weitergemacht hat.',
      'In unserem Garten stehen zwei Apfelbäume und ein sehr mutiges Eichhörnchen.',
      'Bitte bring eine warme Jacke mit, denn die Nächte werden kühl.',
      'Was würdest du mit einer zusätzlichen Stunde am Tag machen?',
      'Im Museum war es still, nur eine Uhr tickte.',
      'Ein kurzer Spaziergang löst manches Problem schneller als der Schreibtisch.',
      'Ich mag meinen Tee stark, meine Bücher dick und meine Morgen langsam.',
      'Der Bäcker öffnet um sechs, und um sieben sind die ersten Brote weg.',
      'Das Tempo kommt von selbst, sobald sich jede Taste vertraut anfühlt.',
      'Jemand hat einen gelben Regenschirm im letzten Zug vergessen.',
      'Wir zählten die Sterne, bis die Wolken zurückkamen.',
      'Zwölf Boxkämpfer jagten Viktor quer über den großen Sylter Deich.',
    ],
  },
};
