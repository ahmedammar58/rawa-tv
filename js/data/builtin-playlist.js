/* ==========================================================================
   RAWA TV — js/data/builtin-playlist.js
   Bundled snapshot of the IPTV-master playlist (IPTV-master/playlist.m3u8),
   filtered to Arabic-language and Iraqi channels, plus the beIN Sports group.
   Kept group-title values: Iraq, Saudi Arabia, United Arab Emirates, Egypt,
   Qatar, Lebanon, News (AR), Documentaries (AR), beIN Sports.
   It is parsed ahead of time so the app has channels on a fresh install
   without any network access or download. The parser output is identical to
   what services/m3u-parser.js produces for the same playlist id.

   Counts: 126 channels, 9 categories:
        1  Documentaries (AR)
       15  beIN Sports
       12  Egypt
       14  Iraq
       15  Lebanon
        8  News (AR)
       12  Qatar
       14  Saudi Arabia
       35  United Arab Emirates
   6 malformed entries skipped, 19 duplicate URLs dropped (from the original full parse).
   revision is bumped whenever the bundled channels change; the app auto-refreshes
   the stored IPTV Master playlist when it differs from revision.
   ========================================================================== */
(function (global) {
  'use strict';

  var RAWA = global.RAWA = global.RAWA || {};

  RAWA.builtinPlaylists = [
    {
      id: 'pl-builtin-iptv-master',
      name: 'IPTV Master',
      url: 'builtin://iptv-master',
      revision: 3,
      skipped: 6,
      duplicates: 19,
      channels: [
 {
  "id": "ch-fx3bkv",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Aghapy TV",
  "url": "https://5b622f07944df.streamlock.net/aghapy.tv/aghapy.smil/playlist.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/en/e/eb/AghapyTV.jpg",
  "tvgId": "AghapyTV.eg",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1ipp10l",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Ghad Plus",
  "url": "https://playlist.fasttvcdn.com/pl/ykvm3f2fhokwxqsurp9xcg/alghad-plus/playlist.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/0/06/AlGhad_TV.png",
  "tvgId": "AlGhadPlus.eg",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1h6oyh2",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Ghad TV",
  "url": "https://eazyvwqssi.erbvr.com/alghadtv/alghadtv.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/0/06/AlGhad_TV.png",
  "tvgId": "AlGhadTV.eg",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-lh7ec3",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Qahera News",
  "url": "https://bcovlive-a.akamaihd.net/d30cbb3350af4cb7a6e05b9eb1bfd850/eu-west-1/6057955906001/playlist.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/ar/b/b0/%D9%82%D9%86%D8%A7%D8%A9_%D8%A7%D9%84%D9%82%D8%A7%D9%87%D8%B1%D8%A9_%D8%A7%D9%84%D8%A5%D8%AE%D8%A8%D8%A7%D8%B1%D9%8A%D8%A9.png",
  "tvgId": "AlQaheraNews.eg",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-rmmynl",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alhayat TV",
  "url": "https://cdn3.wowza.com/5/OE5HREpIcEkySlNT/alhayat-live/ngrp:livestream_all/playlist.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/8/8c/Al-Hayat_Media_Center_Logo_%28variant_2%29.svg",
  "tvgId": "AlhayatTV.eg",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1br9l2s",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Coptic TV",
  "url": "https://ctv.icopts.app/CTV/index.fmp4.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/en/4/4c/Coptic_news.jpg",
  "tvgId": "CopticTV.eg",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-13hj4xn",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Huda TV",
  "url": "https://cdn.bestream.io:19360/elfaro1/elfaro1.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/5/58/Logo_huda_%D8%AD%D8%AC%D9%85_%D9%83%D8%A8%D9%8A%D8%B1.gif",
  "tvgId": "HudaTV.eg",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-pheu24",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Koogi TV",
  "url": "https://5d658d7e9f562.streamlock.net/koogi.tv/koogi.smil/playlist.m3u8",
  "category": "Egypt",
  "logo": null,
  "tvgId": "KoogiTV.eg",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1y2uoz8",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Masr 1",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-masr/956eac069c78a35d47245db6cdbb1575/index.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/7/7c/MBC_Masr_Logo.png",
  "tvgId": "MBCMasr1.eg",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-uo8g78",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Masr 2",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-masr-2/754931856515075b0aabf0e583495c68/index.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/5/53/MBC_Masr_2_Logo.svg",
  "tvgId": "MBCMasr2.eg",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-up5kg0",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Cinema",
  "url": "https://rotana.hibridcdn.net/rotananet/cinemamasr_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Egypt",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/9/92/Rotana_Cinema_Egy.png",
  "tvgId": "RotanaCinema.eg",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1q50ech",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Watan TV",
  "url": "https://rp.tactivemedia.com/watantv_source/live/playlist.m3u8",
  "category": "Egypt",
  "logo": null,
  "tvgId": "WatanTV.eg",
  "attrs": {
   "tvg-chno": "12",
   "tvg-country": "EG"
  }
 },
 {
  "id": "ch-1jzew7o",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Hurra Iraq",
  "url": "https://mbnvvideoingest-i.akamaihd.net/hls/live/1004674/MBNV_ALHURRA_IRAQ/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/mXBZEQP.png",
  "tvgId": "AlhurraTVIraq.iq",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-b62daj",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Hurra",
  "url": "https://mbnvvideoingest-i.akamaihd.net/hls/live/1004673/MBNV_ALHURRA_MAIN/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/0izeu5z.png",
  "tvgId": "AlHurra.iq",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-15az1hs",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Iraqiya",
  "url": "https://cdn.catiacast.video/abr/8d2ffb0aba244e8d9101a9488a7daa05/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/imdV6kL.png",
  "tvgId": null,
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-uypxe0",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Rafidain",
  "url": "https://cdg8.edge.technocdn.com/arrafidaintv/abr_live/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/D78qG91.png",
  "tvgId": "AlRafidainTV.iq",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-1ofsojd",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Rasheed",
  "url": "https://media1.livaat.com/AL-RASHEED-HD/tracks-v1a1/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/SU9HbXY.png",
  "tvgId": "AlRasheedTV.iq",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-1412q20",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Sharqiya News",
  "url": "https://5d94523502c2d.streamlock.net/alsharqiyalive/mystream/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/P6p17ZY.jpg",
  "tvgId": "AlSharqiyaNews.iq",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-17gmbsi",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al-Sharqiya",
  "url": "https://5d94523502c2d.streamlock.net/home/mystream/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/bPYyXNf.png",
  "tvgId": "AlSharqiya.iq",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-1ez4w26",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dijlah Tarab",
  "url": "https://ghaasiflu.online/tarab/tracks-v1a1/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/2SBjjBQ.png",
  "tvgId": "DijlahTarab.iq",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-1wfgl15",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dijlah TV",
  "url": "https://ghaasiflu.online/Dijlah/index.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/FJEeYiz.png",
  "tvgId": "DijlahTV.iq",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-s6l25m",
  "playlistId": "pl-builtin-iptv-master",
  "name": "iNEWS",
  "url": "https://live.i-news.tv/hls/stream.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/PeuBkaH.png",
  "tvgId": "INews.iq",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-1h1gclh",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Iraq Future Ⓢ",
  "url": "https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_040/Stream/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/Z7woTe5.png",
  "tvgId": "IraqFuture.iq",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-176l3zq",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Turkmeneli TV",
  "url": "https://137840.global.ssl.fastly.net/edge/live_6b7c6e205afb11ebb010f5a331abaf98/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/iUhhg4B.png",
  "tvgId": "TurkmeneliTV.iq",
  "attrs": {
   "tvg-chno": "12",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-l3wcd",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Zagros TV",
  "url": "https://5a3ed7a72ed4b.streamlock.net/zagrostv/SMIL:myStream.smil/playlist.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/UjIuIQX.png",
  "tvgId": "ZagrosTV.iq",
  "attrs": {
   "tvg-chno": "13",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-17ja5zm",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alabbassia TV",
  "url": "https://stream.alabbassia.com/live/alabbassia/index.m3u8",
  "category": "Iraq",
  "logo": "https://i.imgur.com/BPyrjO5.png",
  "tvgId": "AlabbassiaTV.iq",
  "attrs": {
   "tvg-chno": "14",
   "tvg-country": "IQ"
  }
 },
 {
  "id": "ch-9jp1lj",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MTV Lebanon",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mtv-lebanon/b8ebb2a5affb812f1541712adde10e26/index.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "MTV.lb",
  "attrs": {
   "tvg-chno": "1"
  }
 },
 {
  "id": "ch-6o4i85",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Tele Liban",
  "url": "https://cdn.catiacast.video/abr/ed8f807e2548db4507d2a6f4ba0c4a06/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "TeleLiban.lb",
  "attrs": {
   "tvg-chno": "2"
  }
 },
 {
  "id": "ch-n6ni0u",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Manar",
  "url": "https://edge.fastpublish.me/live/index.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "AlManar.lb",
  "attrs": {
   "tvg-chno": "3"
  }
 },
 {
  "id": "ch-6wuu08",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Mayadeen",
  "url": "https://mdnlv.cdn.octivid.com/almdn/smil:mpegts.stream.smil/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "AlMayadeenTV.lb",
  "attrs": {
   "tvg-chno": "4"
  }
 },
 {
  "id": "ch-1f0pmw9",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Voice of Lebanon",
  "url": "https://svs.itworkscdn.net/vdltvlive/vdltv.smil/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "VoiceofLebanon.lb",
  "attrs": {
   "tvg-chno": "5"
  }
 },
 {
  "id": "ch-n5nm0y",
  "playlistId": "pl-builtin-iptv-master",
  "name": "NourSAT",
  "url": "https://svs.itworkscdn.net/nour4satlive/livestream/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "Noursat.lb",
  "attrs": {
   "tvg-chno": "6"
  }
 },
 {
  "id": "ch-1sharsl",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Noursat English",
  "url": "https://svs.itworkscdn.net/noursatenglive/noursateng.smil/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "NoursatEnglish.lb",
  "attrs": {
   "tvg-chno": "7"
  }
 },
 {
  "id": "ch-8tpbnj",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Nour Al Koddas",
  "url": "https://svs.itworkscdn.net/nour1satlive/livestream/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "NourAlKoddass.lb",
  "attrs": {
   "tvg-chno": "8"
  }
 },
 {
  "id": "ch-169lbuu",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Nour Al Sharq",
  "url": "https://svs.itworkscdn.net/nour8satlive/livestream/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "NourAlSharq.lb",
  "attrs": {
   "tvg-chno": "9"
  }
 },
 {
  "id": "ch-rpm5ii",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Aliman TV",
  "url": "https://svs.itworkscdn.net/alimanlive/imantv.smil/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "AlImanTV.lb",
  "attrs": {
   "tvg-chno": "10"
  }
 },
 {
  "id": "ch-66yfnu",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Ittihad",
  "url": "http://185.105.4.151:8080/_defapp_/ittihad/index.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "AlIttihadTV.lb",
  "attrs": {
   "tvg-chno": "11"
  }
 },
 {
  "id": "ch-1w8u3ag",
  "playlistId": "pl-builtin-iptv-master",
  "name": "CharityTV",
  "url": "http://185.105.4.236:1935/live/ngrp:livestream_all/live.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "CharityTV.lb",
  "attrs": {
   "tvg-chno": "12"
  }
 },
 {
  "id": "ch-alon89",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Falestinona Channel",
  "url": "https://ffs3.gulfsat.com/Falestinona-TV/index.fmp4.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "FalestinonaChannel.lb",
  "attrs": {
   "tvg-chno": "13"
  }
 },
 {
  "id": "ch-c84tir",
  "playlistId": "pl-builtin-iptv-master",
  "name": "ALWifak News TV",
  "url": "http://alwifaklive.info:1935/live/myStream/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "ALWifakNewsTV.lb",
  "attrs": {
   "tvg-chno": "14"
  }
 },
 {
  "id": "ch-wtcugc",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Arabica TV",
  "url": "http://istream.binarywaves.com:8081/hls/arabica/playlist.m3u8",
  "category": "Lebanon",
  "logo": null,
  "tvgId": "ArabicaTV.lb",
  "attrs": {
   "tvg-chno": "15"
  }
 },
 {
  "id": "ch-10gfqg8",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Qatar Television",
  "url": "https://qatartv.akamaized.net/hls/live/20000609/qtv1/master.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/N5RB4sp.png",
  "tvgId": "QatarTelevision.qa",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-59165e",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Qatar Television 2",
  "url": "https://qatartv.akamaized.net/hls/live/20000611/qtv2/master.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/iWJxDUm.png",
  "tvgId": "QatarTelevision2.qa",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1j5mt4h",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Qatar Television The Holy Quran",
  "url": "https://qatartv.akamaized.net/hls/live/20000612/qtvquran/master1080p.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/N5RB4sp.png",
  "tvgId": "QatarTelevisionTheHolyQuran.qa",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-r1cx8n",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Rayyan",
  "url": "https://alrayyancdn.vidgyor.com/pub-noalrayy3pwz0l/liveabr/playlist_dvr.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/Ts3RjTV.png",
  "tvgId": "AlRayyanTV.qa",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-11aru2f",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Rayyan Old TV",
  "url": "https://alrayyancdn.vidgyor.com/pub-nooldraybinbdh/liveabr/playlist_dvr.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/4qB5iN0.png",
  "tvgId": "AlRayyanOldTV.qa",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-tlulc",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Jazeera Mubasher",
  "url": "https://live-hls-web-ajm.getaj.net/AJM/index.m3u8",
  "category": "Qatar",
  "logo": "https://upload.wikimedia.org/wikipedia/en/9/90/Al_Jazeera_Mubasher_logo.png",
  "tvgId": "AlJazeeraMubasher.qa",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1wf8nt",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Jazeera 2",
  "url": "https://live-hls-web-aja2-gcp.thehlive.com/AJA2/index.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/BB93NQP.png",
  "tvgId": "AlJazeeraChannel2.qa",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1h8c5gx",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alkass One",
  "url": "https://liveeu-gcp.alkassdigital.net/alkass1-p/main.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/10mmlha.png",
  "tvgId": "AlkassOne.qa",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-481ik2",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alkass Two",
  "url": "https://liveeu-gcp.alkassdigital.net/alkass2-p/main.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/8w61kFX.png",
  "tvgId": "AlkassTwo.qa",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-q8uxmb",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alkass Three",
  "url": "https://liveeu-gcp.alkassdigital.net/alkass3-p/main.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/d57BdFh.png",
  "tvgId": "AlkassThree.qa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1c9ocok",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Alkass Four",
  "url": "https://liveeu-gcp.alkassdigital.net/alkass4-p/main.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/iDL65Wu.png",
  "tvgId": "AlkassFour.qa",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1mhpxf7",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Araby TV",
  "url": "https://live.kwikmotion.com/alaraby1live/alaraby_abr/playlist.m3u8",
  "category": "Qatar",
  "logo": "https://i.imgur.com/YMqWEe4.png",
  "tvgId": "AlArabyTV.qa",
  "attrs": {
   "tvg-chno": "12",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-fxusrf",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Saudiya",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-saudi-tv/2ad66056b51fd8c1b624854623112e43/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/GRQTndk.png",
  "tvgId": "AlSaudiya.sa",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-e0q9ko",
  "playlistId": "pl-builtin-iptv-master",
  "name": "SBC Saudi Arabia",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-sbc/90e09c0c28db26435799b4a14892a167/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/9JSQglj.png",
  "tvgId": "SBC.sa",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-91a1d3",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Thikrayat",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-thikrayat/8cfa8fe0c96275735745b89c683b27e3/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/AKa1X9d.png",
  "tvgId": "ThikrayatTV.sa",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-5w9k7u",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Ekhbariya",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-al-ekhbaria/297b3ef1cd0633ad9cfba7473a686a06/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/WcRlHQm.png",
  "tvgId": "AlEkhbariya.sa",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-1oc2qsu",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Saudiya Alaan",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-ksa-now/71ed3aa814c643306c0a8bc4fcc7d17f/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/sEOjApe.png",
  "tvgId": "AlSaudiyaAlaan.sa",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-1pshzvt",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Quran Al Kareem TV",
  "url": "https://al-ekhbaria-prod-dub.shahid.net/out/v1/9885cab0a3ec4008b53bae57a27ca76b/index.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/A2fJysM.png",
  "tvgId": "AlQuranAlKareemTV.sa",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-1eog34p",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Sunnah Al Nabawiyah TV",
  "url": "http://m.live.net.sa:1935/live/sunnah/gmswf.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/S6LcTJv.png",
  "tvgId": "AlSunnahAlNabawiyahTV.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-1n1m7sd",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Cinema KSA",
  "url": "https://rotana.hibridcdn.net/rotananet/cinema_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/pGgp38I.png",
  "tvgId": "RotanaCinemaKSA.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-tfq48x",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Comedy",
  "url": "https://rotana.hibridcdn.net/rotananet/comedy_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/IlT8U6S.png",
  "tvgId": "RotanaComedy.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-jjt2hj",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Khalijia",
  "url": "https://rotana.hibridcdn.net/rotananet/khaleejiya_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/6HMluzv.png",
  "tvgId": "RotanaKhalijia.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-169pa79",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Drama",
  "url": "https://rotana.hibridcdn.net/rotananet/drama_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/btnhPjZ.png",
  "tvgId": "RotanaDrama.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-1835aar",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Classic",
  "url": "https://bcovlive-a.akamaihd.net/0debf5648e584e5fb795c3611c5c0252/eu-central-1/6057955906001/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/pMMUvkt.png",
  "tvgId": "RotanaClassic.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-lam26g",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Ciip",
  "url": "https://rotana.hibridcdn.net/rotananet/clip_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/nhREk0o.png",
  "tvgId": "RotanaClip.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-106u3vl",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Rotana Music",
  "url": "https://rotana.hibridcdn.net/rotananet/music_net-7Y83PP5adWixDF93/playlist.m3u8",
  "category": "Saudi Arabia",
  "logo": "https://i.imgur.com/2zFQbQi.png",
  "tvgId": "RotanaMusic.sa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "SA"
  }
 },
 {
  "id": "ch-36mwty",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Cartoon Network Arabic",
  "url": "https://shls-cartoon-net-prod-dub.shahid.net/out/v1/dc4aa87372374325a66be458f29eab0f/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/b/bb/Cartoon_Network_Arabic_logo.png",
  "tvgId": "CartoonNetworkArabic.ae",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-3wranh",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Arabiya Business",
  "url": "https://live.alarabiya.net/alarabiapublish/aswaaq.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/eEV4r6J.jpg",
  "tvgId": "AlArabiyaBusiness.ae",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-elaslf",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC 1",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-1/15cf99af5de54063fdabfefe66adc075/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/CiA3plN.png",
  "tvgId": "MBC1.ae",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1rjc7k2",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC 2 Ⓢ",
  "url": "http://37.122.156.107:4000/play/a07g/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/n9mSHuP.png",
  "tvgId": "MBC2.ae",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1fj80ay",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC 3",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-3-usa/5d58265a862a476dc7f97694addb5ded/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/PVt8OPN.png",
  "tvgId": "MBC3.ae",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1pyojdl",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC 4",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-4/24f134f1cd63db9346439e96b86ca6ed/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/BcXASJp.png",
  "tvgId": "MBC4.ae",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-lifesq",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC 5",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-5/ee6b000cee0629411b666ab26cb13e9b/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/fRWaDyF.png",
  "tvgId": "MBC5.ae",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-636ieb",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Action Ⓢ",
  "url": "http://37.122.156.107:4000/play/a07h/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/OWZAghw.png",
  "tvgId": "MBCAction.ae",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-7s973j",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Bollywood",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-bollywood/546eb40d7dcf9a209255dd2496903764/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/TTAGFHG.png",
  "tvgId": "MBCBollywood.ae",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-v762sw",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Drama",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-drama/2c28a458e2f3253e678b07ac7d13fe71/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/g5PWnqp.png",
  "tvgId": "MBCDrama.ae",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-jo4v7o",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Max Ⓢ",
  "url": "http://37.122.156.107:4000/play/a07i/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/A02CptP.png",
  "tvgId": "MBCMax.ae",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-wr6gzp",
  "playlistId": "pl-builtin-iptv-master",
  "name": "MBC Persia",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-persia/818ee8e4b592dc497608f066d825bfb4/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/4FXiyjn.png",
  "tvgId": "MBCPersia.ae",
  "attrs": {
   "tvg-chno": "12",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1wd6c6d",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Wanasah",
  "url": "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-wanasah/13e82ea6232fa647c43b26e8a41f173d/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/nLtiXNf.png",
  "tvgId": "Wanasah.ae",
  "attrs": {
   "tvg-chno": "13",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-13om6gi",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Sky News Arabia",
  "url": "https://stream.skynewsarabia.com/hls/sna.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/SvjU4h6.png",
  "tvgId": "SkyNewsArabia.ae",
  "attrs": {
   "tvg-chno": "14",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-uaq3hi",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Baynounah TV",
  "url": "https://vo-live.cdb.cdn.orange.com/Content/Channel/Baynounah/HLS/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://static.wikia.nocookie.net/logopedia/images/6/60/Baynounah_tv_2023.png",
  "tvgId": "BaynounahTV.ae",
  "attrs": {
   "tvg-chno": "15",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-17b40xh",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Ajman TV",
  "url": "https://cdn1.logichost.in/ajmantv/live/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://pbs.twimg.com/profile_images/1085187553563561990/KRKuK_iW_400x400.jpg",
  "tvgId": "AjmanTV.ae",
  "attrs": {
   "tvg-chno": "16",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-83ik6l",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Aan TV",
  "url": "https://shls-live-ak.akamaized.net/out/v1/dfbdea4c1bf149629764e58c6ff314c8/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/7/76/Al_Aan_TV_new_Logo.png",
  "tvgId": "AlAanTV.ae",
  "attrs": {
   "tvg-chno": "17",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-n5fvye",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Abu Dhabi TV",
  "url": "http://admdn2.cdn.mangomolo.com/adtv/smil:adtv.stream.smil/chunklist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/7cNke07.png",
  "tvgId": "AbuDhabiTV.ae",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-18ot1ie",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Abu Dhabi Sports 1",
  "url": "https://vo-live.cdb.cdn.orange.com/Content/Channel/AbuDhabiSportsChannel1/HLS/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Abu_Dhabi_Sports_logo_2023.svg/1920px-Abu_Dhabi_Sports_logo_2023.svg.png",
  "tvgId": "AbuDhabiSports2.ae",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1c2qton",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Abu Dhabi Sports 2",
  "url": "https://vo-live.cdb.cdn.orange.com/Content/Channel/AbuDhabiSportsChannel2/HLS/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Abu_Dhabi_Sports_logo_2023.svg/1920px-Abu_Dhabi_Sports_logo_2023.svg.png",
  "tvgId": "AbuDhabiSports2.ae",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-x87oc8",
  "playlistId": "pl-builtin-iptv-master",
  "name": "National Geographic Abu Dhabi",
  "url": "https://admdn2.cdn.mangomolo.com/nagtv/smil:nagtv.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/fNA00VF.png",
  "tvgId": "NationalGeographicAbuDhabi.ae",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1n9n7qc",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai TV",
  "url": "https://dmisxthvll.cdn.mgmlcdn.com/dubaitvht/smil:dubaitv.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/wZMkKF7.png",
  "tvgId": "DubaiTV.ae",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-rnf190",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai One",
  "url": "https://dminnvll.cdn.mangomolo.com/dubaione/smil:dubaione.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/7/7d/Dubaione-logo.png",
  "tvgId": "DubaiOne.ae",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-4rqavi",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Sports 1",
  "url": "https://dmitnthfr.cdn.mgmlcdn.com/dubaisports/smil:dubaisports.stream.smil/chunklist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-sports-ae.png",
  "tvgId": "DubaiSports1.ae",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-4edsor",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Sports 2",
  "url": "https://dmitwlvvll.cdn.mangomolo.com/dubaisportshd/smil:dubaisportshd.smil/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-sports-ae.png",
  "tvgId": "DubaiSports2.ae",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-20hz1h",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Sports 3",
  "url": "https://dmitwlvvll.cdn.mangomolo.com/dubaisportshd5/smil:dubaisportshd5.smil/index.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-sports-ae.png",
  "tvgId": "DubaiSports3.ae",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-zvzjle",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Racing 1",
  "url": "https://dmisvthvll.cdn.mgmlcdn.com/events/smil:events.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-racing-ae.png",
  "tvgId": "DubaiRacing1.ae",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-5r3bww",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Racing 2",
  "url": "https://dmithrvll.cdn.mangomolo.com/dubairacing/smil:dubairacing.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-racing-ae.png",
  "tvgId": "DubaiRacing2.ae",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1xpgm7q",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Racing 3",
  "url": "https://dmithrvll.cdn.mangomolo.com/dubaimubasher/smil:dubaimubasher.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-racing-ae.png",
  "tvgId": "DubaiRacing3.ae",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-5dsu8a",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Dubai Zaman",
  "url": "https://dmiffthvll.cdn.mangomolo.com/dubaizaman/smil:dubaizaman.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/dd/dubai-zaman-ae.png",
  "tvgId": "DubaiZaman.ae",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-11ncz3y",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Sama Dubai",
  "url": "https://dmieigthvll.cdn.mgmlcdn.com/samadubaiht/smil:samadubai.stream.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/bF6I3N1.jpg",
  "tvgId": "SamaDubai.ae",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-l2k7xu",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Noor Dubai",
  "url": "https://dmiffthvll.cdn.mangomolo.com/noordubaitv/smil:noordubaitv.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/DLe7ZuM.png",
  "tvgId": "NoorDubai.ae",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1r2ndu3",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Sharjah TV",
  "url": "https://live.kwikmotion.com/smc1live/smc1tv.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://www.lyngsat.com/logo/tv/ss/sharjah-tv-ae.png",
  "tvgId": "SharjahTV.ae",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1h43wma",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Sharjah Sports",
  "url": "https://svs.itworkscdn.net/smc4sportslive/smc4.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i.imgur.com/IaRaabJ.jpg",
  "tvgId": "SharjahSports.ae",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1fqvshf",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Wousta",
  "url": "https://svs.itworkscdn.net/alwoustalive/alwoustatv.smil/playlist.m3u8",
  "category": "United Arab Emirates",
  "logo": "https://i5.satexpat.com/cha/ae/al-wousta-95x90.gif",
  "tvgId": "SharjahSports.ae",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "AE"
  }
 },
 {
  "id": "ch-1901y1a",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Jazeera Documentary Ⓖ",
  "url": "https://live-hls-web-ajd.getaj.net/AJD/index.m3u8",
  "category": "Documentaries (AR)",
  "logo": "https://upload.wikimedia.org/wikipedia/en/e/e6/Al_Jazeera_Doc.png",
  "tvgId": "AlJazeeraDocumentary.qa",
  "attrs": {}
 },
 {
  "id": "ch-101tyiw",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Jazeera العربية",
  "url": "https://live-hls-web-aja.getaj.net/AJA/index.m3u8",
  "category": "News (AR)",
  "logo": "https://i.imgur.com/BB93NQP.png",
  "tvgId": "AlJazeeraChannel.qa",
  "attrs": {
   "tvg-chno": "1"
  }
 },
 {
  "id": "ch-1juc991",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Arabiya العربية",
  "url": "https://live.alarabiya.net/alarabiapublish/alarabiya.smil/playlist.m3u8",
  "category": "News (AR)",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Al-Arabiya_new_logo.svg/500px-Al-Arabiya_new_logo.svg.png",
  "tvgId": "AlArabiya.ae",
  "attrs": {
   "tvg-chno": "2"
  }
 },
 {
  "id": "ch-117p99t",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Al Hadath العربية",
  "url": "https://live.alarabiya.net/alarabiapublish/alhadath.smil/alarabiapublish/alhadath_1080p/chunks.m3u8",
  "category": "News (AR)",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/a/ae/Al_Hadath_TV_logo_2023.svg",
  "tvgId": "AlHadath.sa",
  "attrs": {
   "tvg-chno": "3"
  }
 },
 {
  "id": "ch-qkr9g9",
  "playlistId": "pl-builtin-iptv-master",
  "name": "France 24 العربية Ⓨ",
  "url": "https://www.youtube.com/c/FRANCE24Arabic/live",
  "category": "News (AR)",
  "logo": "https://i.imgur.com/61MSiq9.png",
  "tvgId": "France24Arabic.fr",
  "attrs": {
   "tvg-chno": "4"
  }
 },
 {
  "id": "ch-13h07r5",
  "playlistId": "pl-builtin-iptv-master",
  "name": "DW العربية",
  "url": "https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/index.m3u8",
  "category": "News (AR)",
  "logo": "https://i.imgur.com/A1xzjOI.png",
  "tvgId": "DWArabic.de",
  "attrs": {
   "tvg-chno": "5"
  }
 },
 {
  "id": "ch-7jy3j0",
  "playlistId": "pl-builtin-iptv-master",
  "name": "CGTN العربية",
  "url": "https://arabic-livews.cgtn.com/hls/LSveq57bErWLinBnxosqjisZ220802LSTefTAS9zc9mpU08y3np9TH220802cd/playlist.m3u8",
  "category": "News (AR)",
  "logo": "https://i.imgur.com/fMsJYzl.png",
  "tvgId": "CGTNArabic.cn",
  "attrs": {
   "tvg-chno": "6"
  }
 },
 {
  "id": "ch-1jh0s3u",
  "playlistId": "pl-builtin-iptv-master",
  "name": "RT العربية",
  "url": "https://rt-arb.rttv.com/dvr/rtarab/playlist.m3u8",
  "category": "News (AR)",
  "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Russia-today-logo.svg/500px-Russia-today-logo.svg.png",
  "tvgId": "RTArabic.ru",
  "attrs": {
   "tvg-chno": "8"
  }
 },
 {
  "id": "ch-1rrqtdt",
  "playlistId": "pl-builtin-iptv-master",
  "name": "Sahara 24 صحراء",
  "url": "https://live.saharamedias.net:3317/live/shara24live.m3u8",
  "category": "News (AR)",
  "logo": "https://i.imgur.com/nOkf1fU.png",
  "tvgId": "Sahara-24.mr",
  "attrs": {
   "tvg-chno": "9"
  }
 },
 {
  "id": "ch-1ad2bxm",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_hd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/RLrMBlm.png",
  "tvgId": "beINSports.qa",
  "attrs": {
   "tvg-chno": "1",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-h8u4ao",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 1",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_1_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/Vtk2cGI.png",
  "tvgId": "beINSports1.qa",
  "attrs": {
   "tvg-chno": "2",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-kmrwgx",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 2",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_2_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/vUJZSvs.png",
  "tvgId": "beINSports2.qa",
  "attrs": {
   "tvg-chno": "3",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-o0pon6",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 3",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_3_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/UYSMao3.png",
  "tvgId": "beINSports3.qa",
  "attrs": {
   "tvg-chno": "4",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-rengtf",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 4",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_4_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/vwAgJNi.png",
  "tvgId": "beINSports4.qa",
  "attrs": {
   "tvg-chno": "5",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-usl8zo",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 5",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_5_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/2Rha5aY.png",
  "tvgId": "beINSports5.qa",
  "attrs": {
   "tvg-chno": "6",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-y6j15x",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 6",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_6_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/0wBdLYb.png",
  "tvgId": "beINSports6.qa",
  "attrs": {
   "tvg-chno": "7",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-11kgtc6",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 7",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_7_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/iODFwZi.png",
  "tvgId": "beINSports7.qa",
  "attrs": {
   "tvg-chno": "8",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-14yelif",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 8",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_8_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/CaFEyVn.png",
  "tvgId": "beINSports8.qa",
  "attrs": {
   "tvg-chno": "9",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-18ccdoo",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 9",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_9_fhd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://assets.bein.com/mena/sites/3/2023/09/logos-_beINSPORTS9.png",
  "tvgId": "beINSports9.qa",
  "attrs": {
   "tvg-chno": "10",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1i8ohpq",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports News",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sports_news/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/ZNjQzR5.png",
  "tvgId": "beINSportsNews.qa",
  "attrs": {
   "tvg-chno": "11",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-j2obrg",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports English 1",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_1_en_hd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/uqVwDrB.png",
  "tvgId": "beINSportsEnglish1.qa",
  "attrs": {
   "tvg-chno": "12",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1pm6lip",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports 1 France",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_1_fr_hd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/tXqMkzA.png",
  "tvgId": "beINSportsFrench1.qa",
  "attrs": {
   "tvg-chno": "13",
   "tvg-country": "FR"
  }
 },
 {
  "id": "ch-ewvbtk",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports Xtra 1",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_xtra_1_hd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/O9lTxQA.png",
  "tvgId": "beINSportsXtra1.qa",
  "attrs": {
   "tvg-chno": "14",
   "tvg-country": "QA"
  }
 },
 {
  "id": "ch-1o7th7d",
  "playlistId": "pl-builtin-iptv-master",
  "name": "beIN Sports Xtra 2",
  "url": "http://edge01.cdn.omxx.net/live/ar/qa/bein/bein_sport_xtra_2_hd/index.m3u8",
  "category": "beIN Sports",
  "logo": "https://i.imgur.com/08Y2CW1.png",
  "tvgId": "beINSportsXtra2.qa",
  "attrs": {
   "tvg-chno": "15",
   "tvg-country": "QA"
  }
 }
]
    }
  ];
}(window));
