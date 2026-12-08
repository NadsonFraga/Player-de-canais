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
          "url": "",
          "slug": "globosp"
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
          "url": "",
          "slug": "bandsp"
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
          "url": "",
          "slug": "sbt"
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
          "url": "",
          "slug": "recordsp"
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
          "name": "Servidor 2 (Dinâmico)",
          "url": "",
          "slug": "recordnews"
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
          "url": "",
          "slug": "sportv"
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
          "url": "",
          "slug": "sportv2"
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
          "url": "",
          "slug": "sportv3"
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
          "url": "",
          "slug": "premiere"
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
          "url": "",
          "slug": "premiere-2"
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
          "url": "",
          "slug": "premiere-3"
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
          "url": "",
          "slug": "premiere-4"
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
          "url": "",
          "slug": "premiere-5"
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
          "url": "",
          "slug": "premiere-6"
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
          "url": "",
          "slug": "premiere"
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
          "url": "",
          "slug": "bandsports"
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
          "url": "",
          "slug": "combate"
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
          "url": "",
          "slug": "ufcfightpass"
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
          "url": "",
          "slug": "xsports"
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
          "url": "",
          "slug": "bandsports"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/bandsports"
      }
    },
    "ESPN": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "espn"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/espn"
      }
    },
    "ESPN 2": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "espn2"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/espn2"
      }
    },
    "ESPN 3": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "espn3"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/espn3"
      }
    },
    "ESPN 4": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "espn4"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/espn4"
      }
    }
  },
  "Filmes & Séries": {
    "HBO": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "hbo"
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
          "url": "",
          "slug": "hbo2"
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
          "url": "",
          "slug": "hboplus"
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
          "url": "",
          "slug": "hbofamily"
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
          "url": "",
          "slug": "disneyplus1"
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
          "url": "",
          "slug": "max1"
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
          "url": "",
          "slug": "paramount"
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
          "url": "",
          "slug": "primevideo"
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
          "url": "",
          "slug": "telecinepremium"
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
          "url": "",
          "slug": "telecineaction"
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
          "url": "",
          "slug": "telecinepipoca"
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
          "url": "",
          "slug": "telecinefun"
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
          "url": "",
          "slug": "telecinetouch"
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
          "url": "",
          "slug": "telecinecult"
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
          "url": "",
          "slug": "megapix"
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
          "url": "",
          "slug": "tntseries"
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
          "url": "",
          "slug": "tntnovelas"
        }
      ],
      "contingency": {
        "Servidor Alternativo (EmbedTV)": "https://w1.ebtv.lat/tntnovelas"
      }
    },
    "TNT": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "tnt"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/tnt"
      }
    },
    "Warner Channel": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "warner"
        }
      ],
      "contingency": {
        "Servidor Alternativo (RD)": "https://rdembed.online/warner"
      }
    }
  },
  "Infantil": {
    "Cartoon Network": {
      "status": "ONLINE",
      "sources": [
        {
          "name": "Servidor 1 (Principal)",
          "url": "",
          "slug": "cartoonnetwork"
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
          "url": "",
          "slug": "cartoonito"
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
          "url": "",
          "slug": "cartoonito"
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
          "url": "",
          "slug": "discoverykids"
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
          "url": "",
          "slug": "gloob"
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
          "url": "",
          "slug": "discoverychannel"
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
          "url": "",
          "slug": "animalplanet"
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
          "url": "",
          "slug": "globonews"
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
          "url": "",
          "slug": "bandnews"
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
          "url": "",
          "slug": "multishow"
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
          "url": "",
          "slug": "mtv"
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
          "url": "",
          "slug": "cnnbrasil"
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
          "url": "",
          "slug": "24h_chaves"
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
          "url": "",
          "slug": "24h_dragonball"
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
          "name": "Servidor 2 (Dinâmico)",
          "url": "",
          "slug": "24h_naruto"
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
          "url": "",
          "slug": "24h_simpsons"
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
          "url": "",
          "slug": "24h_picapau"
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
          "url": "",
          "slug": "24h_friends"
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
          "url": "",
          "slug": "24h_odeiachris"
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
