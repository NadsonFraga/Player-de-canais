/**
 * TVZINHA ONLINE - Static Fallback Channels Catalog
 * Auto-synchronized dataset for offline resilience.
 */

export const FALLBACK_CHANNELS = {
  "TV Aberta": {
    "Globo": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/b6418495939ef77c31c26dbf47b2a040/error.txt",
          "slug": "globosp",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/b6418495939ef77c31c26dbf47b2a040/error.txt",
          "slug": "globosp",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/b6418495939ef77c31c26dbf47b2a040/error.txt",
          "slug": "globosp",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "SP - Backup": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=globosp",
        "RJ - Backup": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=globorj",
        "BA - Backup": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=globoba",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/globosp"
      }
    },
    "Band": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/53acf18d511449113a624c6bf8453162/error.txt",
          "slug": "bandsp",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/53acf18d511449113a624c6bf8453162/error.txt",
          "slug": "bandsp",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/53acf18d511449113a624c6bf8453162/error.txt",
          "slug": "bandsp",
          "cdn": "CDN 3"
        },
        {
          "name": "Servidor 4 (MultTV Direct)",
          "url": "https://vipwaytvcdn.multtv.tv.br:5444/TVThathi_Band/index.m3u8",
          "slug": "bandsp",
          "cdn": "CDN 4"
        }
      ],
      "contingency": {
        "Servidor 1": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/eventos/band.html?id=019a797e-eeb8-7eda-9518-132403ccb160",
        "Servidor 2": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/eventos/band.html?id=019cc41a-ccc4-75e0-a31f-9bf47fad8d8b",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/bandsp"
      }
    },
    "SBT": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/ab494c585a711687d5fcc56c31395523/error.txt",
          "slug": "sbt",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/ab494c585a711687d5fcc56c31395523/error.txt",
          "slug": "sbt",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/ab494c585a711687d5fcc56c31395523/error.txt",
          "slug": "sbt",
          "cdn": "CDN 3"
        },
        {
          "name": "Servidor 4 (MaisSBT Oficial)",
          "url": "https://aovivo.maissbt.com/indexMobile.m3u8",
          "slug": "sbt",
          "cdn": "CDN 4"
        },
        {
          "name": "Servidor 5 (JMVStream)",
          "url": "https://cdn.live.br1.jmvstream.com/w/LVW-10801/LVW10801_Xvg4R0u57n/chunklist.m3u8",
          "slug": "sbt",
          "cdn": "CDN 5"
        }
      ],
      "contingency": {
        "SP - Principal": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=sbtsp",
        "RJ - Principal": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=sbtrj",
        "Alternativo": "https://youtube-player.sbt.com.br/?videoID=ABVQXgr2LW4&t=0&adunit=/1011235/SBT_Videos/Especiais/SBT_Live/video",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/sbt"
      }
    },
    "Record": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/6721845c4c6b20f03f2a48478ca55f05/error.txt",
          "slug": "recordsp",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/6721845c4c6b20f03f2a48478ca55f05/error.txt",
          "slug": "recordsp",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/6721845c4c6b20f03f2a48478ca55f05/error.txt",
          "slug": "recordsp",
          "cdn": "CDN 3"
        },
        {
          "name": "Servidor 4 (JMVStream)",
          "url": "https://cdn.live.br1.jmvstream.com/w/LVW-10841/LVW10841_mT77z9o2cP/playlist.m3u8",
          "slug": "recordsp",
          "cdn": "CDN 4"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/recordsp"
      }
    },
    "TV Cultura": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Oficial UOL)",
          "url": "https://player-tvcultura.stream.uol.com.br/live/tvcultura.m3u8",
          "slug": "tvcultura",
          "cdn": "CDN Oficial"
        }
      ],
      "contingency": {}
    },
    "Record News": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Oficial Ottera)",
          "url": "https://rnw-rn.otteravision.com/rnw/rn/rnw_rn.m3u8",
          "slug": "recordnews",
          "cdn": "CDN Oficial"
        },
        {
          "name": "Servidor 2 (Direct CDN)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/9cea14569201a7fad301f4915ffd2cce/error.txt",
          "slug": "recordnews",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 3 (Direct CDN)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/9cea14569201a7fad301f4915ffd2cce/error.txt",
          "slug": "recordnews",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 4 (Direct CDN)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/9cea14569201a7fad301f4915ffd2cce/error.txt",
          "slug": "recordnews",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/recordnews"
      }
    },
    "Rede Brasil": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Oficial LogicaHost)",
          "url": "https://video09.logicahost.com.br/redebrasiloficial/redebrasiloficial/playlist.m3u8",
          "slug": "redebrasil",
          "cdn": "CDN Oficial"
        }
      ],
      "contingency": {}
    },
    "TV Câmara": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Oficial Camara Gov)",
          "url": "https://stream3.camara.gov.br/tv1/manifest.m3u8",
          "slug": "tvcamara",
          "cdn": "CDN Oficial"
        }
      ],
      "contingency": {}
    }
  },
  "Esportes": {
    "SporTV": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/98b61ec19e3d812c5b51861f1ace2779/error.txt",
          "slug": "sportv",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/98b61ec19e3d812c5b51861f1ace2779/error.txt",
          "slug": "sportv",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/98b61ec19e3d812c5b51861f1ace2779/error.txt",
          "slug": "sportv",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Alternativo": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=sportv",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/sportv"
      }
    },
    "SporTV 2": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/90091db0ccaeb99b131927f0437bb38e/error.txt",
          "slug": "sportv2",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/90091db0ccaeb99b131927f0437bb38e/error.txt",
          "slug": "sportv2",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/90091db0ccaeb99b131927f0437bb38e/error.txt",
          "slug": "sportv2",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/sportv2"
      }
    },
    "SporTV 3": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/6e6f11aa17ceb5720963cf2607badbaf/error.txt",
          "slug": "sportv3",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/6e6f11aa17ceb5720963cf2607badbaf/error.txt",
          "slug": "sportv3",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/6e6f11aa17ceb5720963cf2607badbaf/error.txt",
          "slug": "sportv3",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (MeuPlayer)": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/primebr.html?id=sportv3",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/sportv3"
      }
    },
    "Premiere": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (MeuPlayer)": "https://meuplayeronlinehd.com/myplay/emb.html?id=https://meuplayeronlinehd.com/myplay/premiere/hls.html?id=premiere",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere"
      }
    },
    "Premiere 2": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/f7e3044affe64ee8b97e42a7cfff5647/error.txt",
          "slug": "premiere2",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/f7e3044affe64ee8b97e42a7cfff5647/error.txt",
          "slug": "premiere2",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/f7e3044affe64ee8b97e42a7cfff5647/error.txt",
          "slug": "premiere2",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere2"
      }
    },
    "Premiere 3": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/fd95751e16eace6b12afe241eb0e78b4/error.txt",
          "slug": "premiere3",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/fd95751e16eace6b12afe241eb0e78b4/error.txt",
          "slug": "premiere3",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/fd95751e16eace6b12afe241eb0e78b4/error.txt",
          "slug": "premiere3",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere3"
      }
    },
    "Premiere 4": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/54665a601eb9595330f566c62af07788/error.txt",
          "slug": "premiere4",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/54665a601eb9595330f566c62af07788/error.txt",
          "slug": "premiere4",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/54665a601eb9595330f566c62af07788/error.txt",
          "slug": "premiere4",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere4"
      }
    },
    "Premiere 5": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/de7b071c1b1f817bd3131a13e9a9eeb4/error.txt",
          "slug": "premiere5",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/de7b071c1b1f817bd3131a13e9a9eeb4/error.txt",
          "slug": "premiere5",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/de7b071c1b1f817bd3131a13e9a9eeb4/error.txt",
          "slug": "premiere5",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere5"
      }
    },
    "Premiere 6": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/eebc5496df836049335a062d59410a76/error.txt",
          "slug": "premiere6",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/eebc5496df836049335a062d59410a76/error.txt",
          "slug": "premiere6",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/eebc5496df836049335a062d59410a76/error.txt",
          "slug": "premiere6",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere6"
      }
    },
    "Premiere Clubes": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/18efea9118bb6a7c42d25b46aa8ac393/error.txt",
          "slug": "premiere",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (NossoPlayer)": "https://nossoplayeronlinehd.ink/tv/premiere-clubes",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/premiere"
      }
    },
    "BandSports": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/bandsports"
      }
    },
    "Combate": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/519b86f60e92e40fa0b7c4268cf3c4b5/error.txt",
          "slug": "combate",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/519b86f60e92e40fa0b7c4268cf3c4b5/error.txt",
          "slug": "combate",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/519b86f60e92e40fa0b7c4268cf3c4b5/error.txt",
          "slug": "combate",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/combate"
      }
    },
    "UFC Fight Pass": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/21cd651b45d777f5be1be55072a8e07c/error.txt",
          "slug": "ufcfightpass",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/21cd651b45d777f5be1be55072a8e07c/error.txt",
          "slug": "ufcfightpass",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/21cd651b45d777f5be1be55072a8e07c/error.txt",
          "slug": "ufcfightpass",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 3 (MeuPlayer)": "https://meuplayeronlinehd.com/myplay/watch.html?id=paramount1",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/ufcfightpass"
      }
    },
    "XSports": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/c4032c60f4123b2e63f6c83c948e245a/error.txt",
          "slug": "xsports",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/c4032c60f4123b2e63f6c83c948e245a/error.txt",
          "slug": "xsports",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/c4032c60f4123b2e63f6c83c948e245a/error.txt",
          "slug": "xsports",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (EmbedCanais)": "https://embedcanaisdetv.xyz/e/index.php?canal=xsports",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/xsports"
      }
    },
    "F1 TV": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/ef01b751262fa161e5c65c3d50b2f871/error.txt",
          "slug": "bandsports",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/bandsports"
      }
    }
  },
  "Filmes & Séries": {
    "HBO": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/9770e4ae671c5e8d401bc5051509bbbc/error.txt",
          "slug": "hbo",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/9770e4ae671c5e8d401bc5051509bbbc/error.txt",
          "slug": "hbo",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/9770e4ae671c5e8d401bc5051509bbbc/error.txt",
          "slug": "hbo",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/hbo"
      }
    },
    "HBO 2": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/9295c092ebd1c1e62e27cdd48bc06338/error.txt",
          "slug": "hbo2",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/9295c092ebd1c1e62e27cdd48bc06338/error.txt",
          "slug": "hbo2",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/9295c092ebd1c1e62e27cdd48bc06338/error.txt",
          "slug": "hbo2",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/hbo2"
      }
    },
    "HBO Plus": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/86293e70915629e1262fc51743c78f43/error.txt",
          "slug": "hboplus",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/86293e70915629e1262fc51743c78f43/error.txt",
          "slug": "hboplus",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/86293e70915629e1262fc51743c78f43/error.txt",
          "slug": "hboplus",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/hboplus"
      }
    },
    "HBO Family": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/90c51deb32a8e78032943a42c20f0626/error.txt",
          "slug": "hbofamily",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/90c51deb32a8e78032943a42c20f0626/error.txt",
          "slug": "hbofamily",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/90c51deb32a8e78032943a42c20f0626/error.txt",
          "slug": "hbofamily",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/hbofamily"
      }
    },
    "Disney+": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/a459279e7f6f0f951c17fa0bf2b11377/error.txt",
          "slug": "disneyplus1",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/a459279e7f6f0f951c17fa0bf2b11377/error.txt",
          "slug": "disneyplus1",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/a459279e7f6f0f951c17fa0bf2b11377/error.txt",
          "slug": "disneyplus1",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1": "https://embedcanaisdetv.xyz/e/index.php?canal=disneyplus/",
        "Servidor 2": "https://embedcanaisdetv.xyz/e/index.php?canal=disneyplus02/",
        "Servidor 3": "https://embedcanaisdetv.xyz/e/index.php?canal=disneyplus03/",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/disneyplus1"
      }
    },
    "Max": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/d68d9b6d6850e3d6a713c2c82d73e4d6/error.txt",
          "slug": "max1",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/d68d9b6d6850e3d6a713c2c82d73e4d6/error.txt",
          "slug": "max1",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/d68d9b6d6850e3d6a713c2c82d73e4d6/error.txt",
          "slug": "max1",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1": "https://embedcanaisdetv.xyz/e/index.php?canal=max/",
        "Servidor 2": "https://embedcanaisdetv.xyz/e/index.php?canal=max02/",
        "Servidor 3": "https://embedcanaisdetv.xyz/e/index.php?canal=max03/",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/max1"
      }
    },
    "Paramount+": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/268349aa429cc49fa2ebf2231d83a20c/error.txt",
          "slug": "paramountplus",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/268349aa429cc49fa2ebf2231d83a20c/error.txt",
          "slug": "paramountplus",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/268349aa429cc49fa2ebf2231d83a20c/error.txt",
          "slug": "paramountplus",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1": "https://embedcanaisdetv.xyz/e/index.php?canal=paramountplus/",
        "Servidor 2": "https://embedcanaisdetv.xyz/e/index.php?canal=paramountplus02/",
        "Servidor 3": "https://embedcanaisdetv.xyz/e/index.php?canal=paramountplus03/",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/paramountplus"
      }
    },
    "Prime Video": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/969f0af8d8f53e9990c639c1837c350d/error.txt",
          "slug": "primevideo",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/969f0af8d8f53e9990c639c1837c350d/error.txt",
          "slug": "primevideo",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/969f0af8d8f53e9990c639c1837c350d/error.txt",
          "slug": "primevideo",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1": "https://embedcanaisdetv.xyz/e/index.php?canal=amazonprimevideo",
        "Servidor 2": "https://embedcanaisdetv.xyz/e/index.php?canal=amazonprimevideo02",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/primevideo"
      }
    },
    "Telecine Premium": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/b76d5b9feb7a336eb9251231460d95c3/error.txt",
          "slug": "telecinepremium",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/b76d5b9feb7a336eb9251231460d95c3/error.txt",
          "slug": "telecinepremium",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/b76d5b9feb7a336eb9251231460d95c3/error.txt",
          "slug": "telecinepremium",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecinepremium"
      }
    },
    "Telecine Action": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/698f8b2dd4a3cbbfbaea3e37b3e87ba7/error.txt",
          "slug": "telecineaction",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/698f8b2dd4a3cbbfbaea3e37b3e87ba7/error.txt",
          "slug": "telecineaction",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/698f8b2dd4a3cbbfbaea3e37b3e87ba7/error.txt",
          "slug": "telecineaction",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecineaction"
      }
    },
    "Telecine Pipoca": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/d8de684f0ad11933ea31c3d8d1a976be/error.txt",
          "slug": "telecinepipoca",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/d8de684f0ad11933ea31c3d8d1a976be/error.txt",
          "slug": "telecinepipoca",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/d8de684f0ad11933ea31c3d8d1a976be/error.txt",
          "slug": "telecinepipoca",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecinepipoca"
      }
    },
    "Telecine Fun": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/0f52d6ef06267aec153771a1d914ee51/error.txt",
          "slug": "telecinefun",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/0f52d6ef06267aec153771a1d914ee51/error.txt",
          "slug": "telecinefun",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/0f52d6ef06267aec153771a1d914ee51/error.txt",
          "slug": "telecinefun",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecinefun"
      }
    },
    "Telecine Touch": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/0d0773d422d5ede90b99340b1058a789/error.txt",
          "slug": "telecinetouch",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/0d0773d422d5ede90b99340b1058a789/error.txt",
          "slug": "telecinetouch",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/0d0773d422d5ede90b99340b1058a789/error.txt",
          "slug": "telecinetouch",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecinetouch"
      }
    },
    "Telecine Cult": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/0b00bb43958a4388c9d5e662cd020a57/error.txt",
          "slug": "telecinecult",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/0b00bb43958a4388c9d5e662cd020a57/error.txt",
          "slug": "telecinecult",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/0b00bb43958a4388c9d5e662cd020a57/error.txt",
          "slug": "telecinecult",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/telecinecult"
      }
    },
    "Megapix": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/d1ecd62f865b0b21de2e03c570cbb7c3/error.txt",
          "slug": "megapix",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/d1ecd62f865b0b21de2e03c570cbb7c3/error.txt",
          "slug": "megapix",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/d1ecd62f865b0b21de2e03c570cbb7c3/error.txt",
          "slug": "megapix",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/megapix"
      }
    },
    "TNT Séries": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/cdcfe2b37ec1c6b247090ca1c751aa4a/error.txt",
          "slug": "tntseries",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/cdcfe2b37ec1c6b247090ca1c751aa4a/error.txt",
          "slug": "tntseries",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/cdcfe2b37ec1c6b247090ca1c751aa4a/error.txt",
          "slug": "tntseries",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/tntseries"
      }
    },
    "TNT Novelas": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/2a387068ab8e2d212a9a0ac7dfb7f075/error.txt",
          "slug": "tntnovelas",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/2a387068ab8e2d212a9a0ac7dfb7f075/error.txt",
          "slug": "tntnovelas",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/2a387068ab8e2d212a9a0ac7dfb7f075/error.txt",
          "slug": "tntnovelas",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/tntnovelas"
      }
    }
  },
  "Infantil": {
    "Cartoon Network": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/70a0c069ea411b2c13b5b7fc59a6bde4/error.txt",
          "slug": "cartoonnetwork",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/70a0c069ea411b2c13b5b7fc59a6bde4/error.txt",
          "slug": "cartoonnetwork",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/70a0c069ea411b2c13b5b7fc59a6bde4/error.txt",
          "slug": "cartoonnetwork",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/cartoonnetwork"
      }
    },
    "Cartoonito": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/cartoonito"
      }
    },
    "Boomerang": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/579c4af40d34a698a92c23f997cfd184/error.txt",
          "slug": "cartoonito",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (NossoPlayer)": "https://nossoplayeronlinehd.ink/tv/boomerang",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/cartoonito"
      }
    },
    "DreamWorks TV": {
      "status": "UNAVAILABLE",
      "sources": [
        {
          "name": "Servidor 1 (Direct HTTPS)",
          "url": "https://cdn-aovivo-atualplay.nxtv.com.br/DREAMWORKS/index.m3u8?token=ff3ca6a3-1f5e-4ad2-a2fc-609daadc8b88",
          "slug": "dreamworks",
          "cdn": "CDN 1"
        }
      ],
      "contingency": {
        "Servidor 1 (NossoPlayer)": "https://nossoplayeronlinehd.ink/tv/dreamworks"
      }
    },
    "Discovery Kids": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/ceb703c756e60c9dc3f87e216b9cb7a6/error.txt",
          "slug": "discoverykids",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/ceb703c756e60c9dc3f87e216b9cb7a6/error.txt",
          "slug": "discoverykids",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/ceb703c756e60c9dc3f87e216b9cb7a6/error.txt",
          "slug": "discoverykids",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/discoverykids"
      }
    },
    "Gloob": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/115773c8face8e7f451cee28fa8db042/error.txt",
          "slug": "gloob",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/115773c8face8e7f451cee28fa8db042/error.txt",
          "slug": "gloob",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/115773c8face8e7f451cee28fa8db042/error.txt",
          "slug": "gloob",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/gloob"
      }
    }
  },
  "Documentários & Variedades": {
    "Discovery Channel": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/9f14d14142bed3a38256005dd03e7997/error.txt",
          "slug": "discoverychannel",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/9f14d14142bed3a38256005dd03e7997/error.txt",
          "slug": "discoverychannel",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/9f14d14142bed3a38256005dd03e7997/error.txt",
          "slug": "discoverychannel",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/discoverychannel"
      }
    },
    "Animal Planet": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/147848da23efc65425867c3bb6ac9c45/error.txt",
          "slug": "animalplanet",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/147848da23efc65425867c3bb6ac9c45/error.txt",
          "slug": "animalplanet",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/147848da23efc65425867c3bb6ac9c45/error.txt",
          "slug": "animalplanet",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/animalplanet"
      }
    },
    "GloboNews": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/8ddd36acdd1c8918fa867188ba408295/error.txt",
          "slug": "globonews",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/8ddd36acdd1c8918fa867188ba408295/error.txt",
          "slug": "globonews",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/8ddd36acdd1c8918fa867188ba408295/error.txt",
          "slug": "globonews",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor 1 (EmbedCanais)": "https://embedcanaisdetv.xyz/e/index.php?canal=globonews",
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/globonews"
      }
    },
    "BandNews": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/bd26b137247d6ffbf1c999a22dd0aca2/error.txt",
          "slug": "bandnews",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/bd26b137247d6ffbf1c999a22dd0aca2/error.txt",
          "slug": "bandnews",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/bd26b137247d6ffbf1c999a22dd0aca2/error.txt",
          "slug": "bandnews",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/bandnews"
      }
    },
    "Multishow": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/92daa8876c905303f473c82e5b473a33/error.txt",
          "slug": "multishow",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/92daa8876c905303f473c82e5b473a33/error.txt",
          "slug": "multishow",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/92daa8876c905303f473c82e5b473a33/error.txt",
          "slug": "multishow",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/multishow"
      }
    },
    "MTV": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/1f8721f4d2f7fad4127c355d8632c402/error.txt",
          "slug": "mtv",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/1f8721f4d2f7fad4127c355d8632c402/error.txt",
          "slug": "mtv",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/1f8721f4d2f7fad4127c355d8632c402/error.txt",
          "slug": "mtv",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/mtv"
      }
    },
    "CNN Brasil": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/91fdd66ffb9d5f162e14fa4d10f78b74/error.txt",
          "slug": "cnnbrasil",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/91fdd66ffb9d5f162e14fa4d10f78b74/error.txt",
          "slug": "cnnbrasil",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/91fdd66ffb9d5f162e14fa4d10f78b74/error.txt",
          "slug": "cnnbrasil",
          "cdn": "CDN 3"
        },
        {
          "name": "Servidor 4 (Oficial Cloudfront HEVC)",
          "url": "https://d25usgadhphvwi.cloudfront.net/hls/stv-plus1920x1080/playlist.m3u8",
          "slug": "cnnbrasil",
          "cdn": "CDN Oficial"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/cnnbrasil"
      }
    }
  },
  "Séries 24h": {
    "Chaves 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/4b8b6bd8bb43ff6aefcd7c6812baf351/error.txt",
          "slug": "24h_chaves",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/4b8b6bd8bb43ff6aefcd7c6812baf351/error.txt",
          "slug": "24h_chaves",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/4b8b6bd8bb43ff6aefcd7c6812baf351/error.txt",
          "slug": "24h_chaves",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_chaves"
      }
    },
    "Dragon Ball 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/4980323ad2fce0fb10075efab85e8ba9/error.txt",
          "slug": "24h_dragonball",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/4980323ad2fce0fb10075efab85e8ba9/error.txt",
          "slug": "24h_dragonball",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/4980323ad2fce0fb10075efab85e8ba9/error.txt",
          "slug": "24h_dragonball",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_dragonball"
      }
    },
    "Naruto 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/5f6df5a173d7340007c559f7/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "naruto_24h",
          "cdn": "Pluto TV"
        },
        {
          "name": "Servidor 2 (Direct CDN)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/a7baad45bf9b95323797e2a74db1fad1/error.txt",
          "slug": "24h_naruto",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 3 (Direct CDN)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/a7baad45bf9b95323797e2a74db1fad1/error.txt",
          "slug": "24h_naruto",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 4 (Direct CDN)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/a7baad45bf9b95323797e2a74db1fad1/error.txt",
          "slug": "24h_naruto",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_naruto"
      }
    },
    "Os Simpsons 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/311062dac9476a43e1a8e9bad98c7203/error.txt",
          "slug": "24h_simpsons",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/311062dac9476a43e1a8e9bad98c7203/error.txt",
          "slug": "24h_simpsons",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/311062dac9476a43e1a8e9bad98c7203/error.txt",
          "slug": "24h_simpsons",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_simpsons"
      }
    },
    "Pica-Pau 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/5bf7c5599999ce0124efdcdab2ad94b2/error.txt",
          "slug": "24h_picapau",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/5bf7c5599999ce0124efdcdab2ad94b2/error.txt",
          "slug": "24h_picapau",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/5bf7c5599999ce0124efdcdab2ad94b2/error.txt",
          "slug": "24h_picapau",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_picapau"
      }
    },
    "Friends 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/8352b6dbda5d5ab132a7015c3b8407f0/error.txt",
          "slug": "24h_friends",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/8352b6dbda5d5ab132a7015c3b8407f0/error.txt",
          "slug": "24h_friends",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/8352b6dbda5d5ab132a7015c3b8407f0/error.txt",
          "slug": "24h_friends",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_friends"
      }
    },
    "Todo Mundo Odeia o Chris 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "https://83bd6be8efcaa9e14801e99e469801a4.sv-nl-05-cloudfront-net.lat/stream/2fb36348e7f6eb550f23ac2f34bd1120/error.txt",
          "slug": "24h_odeiachris",
          "cdn": "CDN 1"
        },
        {
          "name": "Servidor 2 (Backup)",
          "url": "https://5eae58763dcbe2a0584afac0ef91415a.sv-nl-05-cloudfront-net.lat/stream/2fb36348e7f6eb550f23ac2f34bd1120/error.txt",
          "slug": "24h_odeiachris",
          "cdn": "CDN 2"
        },
        {
          "name": "Servidor 3 (Reserva)",
          "url": "https://52d080a3e172c33fd6886a37e7.sv-nl-05-cloudfront-net.lat/stream/2fb36348e7f6eb550f23ac2f34bd1120/error.txt",
          "slug": "24h_odeiachris",
          "cdn": "CDN 3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/24h_odeiachris"
      }
    },
    "South Park 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/609ae66b359b270007869ff1/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "south_park_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "MasterChef Brasil 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/6051515bb564990007f369f6/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "masterchef_brasil_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "Star Trek 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/5fd3d7fc349ff00007817eb4/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "star_trek_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "Os Trapalhões 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/613fd20be0c3130007e9d40a/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "os_trapalhões_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "Pluto TV Anime 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/5f12136385bccc00070142ed/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "pluto_tv_anime_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "Turma da Mônica 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/5f997e44949bc70007a6941e/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "turma_da_monica_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    },
    "Bob Esponja 24h": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Pluto TV HD)",
          "url": "https://service-stitcher.clusters.pluto.tv/stitch/hls/channel/62545c0b002f4b0007688b61/master.m3u8?advertisingId=&appName=web&appVersion=na&app_name=web&clientDeviceType=0&deviceDNT=0&deviceId=na&deviceMake=Chrome&deviceModel=web&deviceType=web&deviceVersion=na&includeExtendedEvents=false&serverSideAds=false&sid=na",
          "slug": "bob_esponja_24h",
          "cdn": "Pluto TV"
        }
      ],
      "contingency": {}
    }
  }
};
