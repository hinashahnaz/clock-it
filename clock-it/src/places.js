// Place names and time zone abbreviations, each pointing at an official time zone name.
(function (root) {
  const LIST = `
Asia/Karachi: Pakistan, Karachi, Lahore, Islamabad, Rawalpindi, Pindi, Peshawar, Faisalabad, Multan, Quetta, Sialkot
Asia/Tokyo: Japan, Tokyo, Osaka, Kyoto, Yokohama, Sapporo, Fukuoka, Nagoya
America/Los_Angeles: San Francisco, SF, Los Angeles, LA, California, Seattle, Portland, San Diego, San Jose, Oakland, Berkeley, Las Vegas, Pacific
America/New_York: New York, NYC, Boston, Washington, Philadelphia, Miami, Atlanta, Providence, Eastern
America/Chicago: Chicago, Austin, Houston, Dallas, Texas, Minneapolis, New Orleans, Central
America/Denver: Denver, Salt Lake City, Boulder, Mountain
America/Phoenix: Phoenix, Arizona
America/Toronto: Toronto, Ottawa, Montreal
America/Vancouver: Vancouver
America/Mexico_City: Mexico, Mexico City
America/Argentina/Buenos_Aires: Argentina, Buenos Aires, BA
America/Sao_Paulo: Sao Paulo, São Paulo, Rio, Rio de Janeiro, Brasilia
America/Bogota: Colombia, Bogota, Bogotá, Medellin
America/Lima: Peru, Lima
America/Santiago: Chile, Santiago
Europe/Berlin: Germany, Berlin, Munich, Hamburg, Frankfurt, Cologne, Stuttgart, Leipzig
Europe/London: UK, England, Scotland, Britain, London, Manchester, Edinburgh, Oxford, Cambridge, Birmingham, Glasgow
Europe/Dublin: Ireland, Dublin
Europe/Paris: France, Paris, Lyon, Marseille
Europe/Madrid: Spain, Madrid, Barcelona, Valencia
Europe/Lisbon: Portugal, Lisbon, Porto
Europe/Rome: Italy, Rome, Milan, Florence, Venice
Europe/Amsterdam: Netherlands, Amsterdam, Rotterdam, The Hague
Europe/Brussels: Belgium, Brussels
Europe/Zurich: Switzerland, Zurich, Geneva
Europe/Vienna: Austria, Vienna
Europe/Prague: Czechia, Prague
Europe/Warsaw: Poland, Warsaw, Krakow
Europe/Budapest: Hungary, Budapest
Europe/Stockholm: Sweden, Stockholm
Europe/Oslo: Norway, Oslo
Europe/Copenhagen: Denmark, Copenhagen
Europe/Helsinki: Finland, Helsinki
Europe/Athens: Greece, Athens
Europe/Istanbul: Turkey, Türkiye, Istanbul, Ankara
Europe/Kyiv: Ukraine, Kyiv, Kiev
Europe/Moscow: Moscow
Asia/Seoul: Korea, South Korea, Seoul, Busan
Asia/Taipei: Taiwan, Taipei
Asia/Shanghai: China, Beijing, Shanghai, Shenzhen
Asia/Hong_Kong: Hong Kong
Asia/Singapore: Singapore
Asia/Kolkata: India, Delhi, New Delhi, Mumbai, Bangalore, Bengaluru, Hyderabad, Chennai, Kolkata, Pune
Asia/Dhaka: Bangladesh, Dhaka
Asia/Kathmandu: Nepal, Kathmandu
Asia/Colombo: Sri Lanka, Colombo
Asia/Kabul: Afghanistan, Kabul
Asia/Dubai: UAE, Dubai, Abu Dhabi
Asia/Riyadh: Saudi Arabia, Saudi, Riyadh, Jeddah, Mecca, Makkah, Madinah
Asia/Qatar: Qatar, Doha
Asia/Tehran: Iran, Tehran
Asia/Amman: Jordan, Amman
Asia/Beirut: Lebanon, Beirut
Asia/Jerusalem: Israel, Jerusalem, Tel Aviv
Asia/Bangkok: Thailand, Bangkok
Asia/Ho_Chi_Minh: Vietnam, Hanoi, Ho Chi Minh City, Saigon
Asia/Jakarta: Jakarta
Asia/Kuala_Lumpur: Malaysia, Kuala Lumpur
Asia/Manila: Philippines, Manila
Asia/Tashkent: Uzbekistan, Tashkent
Asia/Almaty: Kazakhstan, Almaty
Africa/Cairo: Egypt, Cairo
Africa/Lagos: Nigeria, Lagos, Abuja
Africa/Accra: Ghana, Accra
Africa/Nairobi: Kenya, Nairobi
Africa/Addis_Ababa: Ethiopia, Addis Ababa
Africa/Casablanca: Morocco, Casablanca
Africa/Johannesburg: South Africa, Johannesburg, Cape Town
Australia/Sydney: Sydney, Melbourne, Canberra
Australia/Brisbane: Brisbane
Australia/Perth: Perth
Pacific/Auckland: New Zealand, Auckland, Wellington
Pacific/Honolulu: Hawaii, Honolulu`;

  const PLACES = new Map(); // "lahore" -> {zone, label}
  for (const line of LIST.trim().split('\n')) {
    const [zone, names] = line.split(': ');
    for (const n of names.split(', ')) PLACES.set(n.toLowerCase(), { zone, label: n });
  }

  // abbreviation -> [zone, label, offset in minutes when written literally]
  const ABBR = {
    ET: ['America/New_York', 'New York'], EST: ['America/New_York', 'New York', -300], EDT: ['America/New_York', 'New York', -240],
    CT: ['America/Chicago', 'Chicago'], CST: ['America/Chicago', 'Chicago', -360], CDT: ['America/Chicago', 'Chicago', -300],
    MT: ['America/Denver', 'Denver'], MST: ['America/Denver', 'Denver', -420], MDT: ['America/Denver', 'Denver', -360],
    PT: ['America/Los_Angeles', 'San Francisco'], PST: ['America/Los_Angeles', 'San Francisco', -480], PDT: ['America/Los_Angeles', 'San Francisco', -420],
    AKT: ['America/Anchorage', 'Alaska'], HST: ['Pacific/Honolulu', 'Hawaii'],
    CET: ['Europe/Berlin', 'Central Europe', 60], CEST: ['Europe/Berlin', 'Central Europe', 120],
    EET: ['Europe/Athens', 'Eastern Europe', 120], EEST: ['Europe/Athens', 'Eastern Europe', 180],
    WET: ['Europe/Lisbon', 'Lisbon', 0], WEST: ['Europe/Lisbon', 'Lisbon', 60],
    BST: ['Europe/London', 'London', 60], MSK: ['Europe/Moscow', 'Moscow'], TRT: ['Europe/Istanbul', 'Istanbul'],
    PKT: ['Asia/Karachi', 'Pakistan'], IST: ['Asia/Kolkata', 'India'], NPT: ['Asia/Kathmandu', 'Nepal'],
    GST: ['Asia/Dubai', 'Dubai'], ICT: ['Asia/Bangkok', 'Bangkok'], WIB: ['Asia/Jakarta', 'Jakarta'],
    SGT: ['Asia/Singapore', 'Singapore'], HKT: ['Asia/Hong_Kong', 'Hong Kong'], PHT: ['Asia/Manila', 'Manila'],
    JST: ['Asia/Tokyo', 'Japan'], KST: ['Asia/Seoul', 'Korea'],
    AEST: ['Australia/Sydney', 'Sydney', 600], AEDT: ['Australia/Sydney', 'Sydney', 660], AWST: ['Australia/Perth', 'Perth'],
    NZST: ['Pacific/Auckland', 'New Zealand', 720], NZDT: ['Pacific/Auckland', 'New Zealand', 780],
    ART: ['America/Argentina/Buenos_Aires', 'Buenos Aires'], BRT: ['America/Sao_Paulo', 'Sao Paulo'],
    EAT: ['Africa/Nairobi', 'Nairobi'], WAT: ['Africa/Lagos', 'Lagos'], SAST: ['Africa/Johannesburg', 'South Africa'],
  };

  const OLD = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Europe/Kiev': 'Europe/Kyiv', 'Asia/Saigon': 'Asia/Ho_Chi_Minh',
    'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Asia/Rangoon': 'Asia/Yangon' };
  const cityOf = zone => zone === 'UTC' ? 'UTC' : (OLD[zone] || zone).split('/').pop().replace(/_/g, ' ');

  let all;
  function everyPlace() {
    if (all) return all;
    all = [...PLACES.values()];
    const have = new Set(all.map(p => p.label.toLowerCase()));
    for (const zone of Intl.supportedValuesOf('timeZone')) {
      const label = cityOf(zone);
      if (zone.includes('/') && !zone.startsWith('Etc/') && !have.has(label.toLowerCase())) all.push({ zone, label });
    }
    return all;
  }
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function search(query, max = 6) {
    const q = plain(query);
    if (!q) return [];
    const starts = [], inside = [];
    for (const p of everyPlace()) {
      const n = plain(p.label);
      if (n === q) starts.unshift(p); else if (n.startsWith(q)) starts.push(p); else if (n.includes(' ' + q)) inside.push(p);
    }
    return [...starts, ...inside].slice(0, max);
  }

  root.TTPlaces = { PLACES, ABBR, cityOf, search };
  if (typeof module !== 'undefined') module.exports = root.TTPlaces;
})(typeof globalThis !== 'undefined' ? globalThis : this);
