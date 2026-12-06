"use strict";
globalThis.ZenFeedPlus = globalThis.ZenFeedPlus || {};
globalThis.ZenFeedPlus.BundledRules = {
  "schemaVersion": 1,
  "version": "1.4.1",
  "changelog": [
    "Recognize inline SVG ad labels, tracking-only byline references, and unmarked feed rows with verified disclosures.",
    "Hide verified right-column ads independently of News Feed cards and report their count."
  ],
  "rules": [
    {
      "id": "sponsored.header.exact",
      "category": "sponsored",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "headerLabel",
      "evidence": "headerLabel",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Sponsored",
          "Paid partnership"
        ],
        "vi": [
          "Được tài trợ",
          "Quan hệ đối tác có trả phí"
        ],
        "de": [
          "Gesponsert"
        ],
        "es": [
          "Patrocinado",
          "Publicidad"
        ],
        "fr": [
          "Sponsorisé"
        ],
        "pt": [
          "Patrocinado"
        ],
        "zh": [
          "贊助",
          "赞助"
        ]
      },
      "version": "1.4.0",
      "fixture": "sponsored-header",
      "enabled": true
    },
    {
      "id": "sponsored.header.accessible",
      "category": "sponsored",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "headerAdLink",
      "evidence": "headerAdLink",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Ad",
          "Sponsored",
          "Sponsored content",
          "Paid partnership"
        ],
        "vi": [
          "Quảng cáo",
          "Được tài trợ",
          "Nội dung được tài trợ",
          "Quan hệ đối tác có trả phí"
        ],
        "de": [
          "Gesponsert",
          "Anzeige"
        ],
        "es": [
          "Patrocinado",
          "Publicidad"
        ],
        "fr": [
          "Sponsorisé",
          "Publicité"
        ],
        "ja": [
          "広告"
        ],
        "ko": [
          "광고"
        ],
        "pt": [
          "Patrocinado",
          "Anúncio"
        ],
        "zh": [
          "贊助",
          "赞助",
          "廣告",
          "广告"
        ]
      },
      "version": "1.4.1",
      "fixture": "initial-positioned-ad",
      "enabled": true
    },
    {
      "id": "sponsored.header.disclosure",
      "category": "sponsored",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "headerAdDestination",
      "evidence": "headerAdDestination",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Facebook ads disclosure"
        ],
        "vi": [
          "Thông tin quảng cáo trên Facebook"
        ]
      },
      "version": "1.4.0",
      "fixture": "sponsored-disclosure",
      "enabled": true
    },
    {
      "id": "sponsored.card.structure",
      "category": "sponsored",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "adStructure",
      "evidence": "adStructure",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Paid feed placement"
        ],
        "vi": [
          "Vị trí quảng cáo trên Bảng tin"
        ]
      },
      "version": "1.4.0",
      "fixture": "sponsored-structure",
      "enabled": true
    },
    {
      "id": "suggested.posts.header.exact",
      "category": "suggestedPosts",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "headerLabel",
      "evidence": "headerLabel",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Suggested for you",
          "Suggested post"
        ],
        "vi": [
          "Được đề xuất cho bạn",
          "Bài viết được đề xuất"
        ]
      },
      "version": "1.3.0",
      "fixture": "suggested-post",
      "enabled": true
    },
    {
      "id": "suggested.people.module",
      "category": "people",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "peopleModule",
      "evidence": "peopleModule",
      "targetContainer": "module",
      "confidence": "high",
      "languages": {
        "en": [
          "People you may know",
          "People you might know",
          "Friend suggestions",
          "Suggested friends"
        ],
        "vi": [
          "Những người bạn có thể biết",
          "Người bạn có thể biết",
          "Gợi ý kết bạn",
          "Đề xuất kết bạn"
        ]
      },
      "version": "1.3.0",
      "fixture": "people-module",
      "enabled": true
    },
    {
      "id": "suggested.groups.module",
      "category": "groups",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "groupsModule",
      "evidence": "groupsModule",
      "targetContainer": "module",
      "confidence": "high",
      "languages": {
        "en": [
          "Suggested groups",
          "Groups you may like",
          "Groups you might like",
          "Groups you should join",
          "Groups to join",
          "Groups you can join"
        ],
        "vi": [
          "Nhóm được đề xuất",
          "Nhóm bạn có thể thích",
          "Nhóm bạn nên tham gia",
          "Gợi ý nhóm",
          "Nhóm bạn có thể tham gia",
          "Nhóm nên tham gia"
        ]
      },
      "version": "1.3.0",
      "fixture": "suggested-groups-module",
      "enabled": true
    },
    {
      "id": "suggested.pages.module",
      "category": "pages",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "pagesModule",
      "evidence": "pagesModule",
      "targetContainer": "module",
      "confidence": "high",
      "languages": {
        "en": [
          "Suggested pages",
          "Pages you may like",
          "Pages you might like",
          "Pages to follow",
          "Pages you can follow"
        ],
        "vi": [
          "Trang được đề xuất",
          "Trang bạn có thể thích",
          "Gợi ý trang",
          "Trang nên theo dõi",
          "Trang bạn có thể theo dõi"
        ]
      },
      "version": "1.3.0",
      "fixture": "suggested-pages-module",
      "enabled": true
    },
    {
      "id": "suggested.stories.header.exact",
      "category": "stories",
      "surface": "newsFeed",
      "supportedHost": [
        "facebook.com",
        "www.facebook.com"
      ],
      "criterion": "headerLabel",
      "evidence": "headerLabel",
      "targetContainer": "card",
      "confidence": "high",
      "languages": {
        "en": [
          "Suggested stories",
          "Stories you may like"
        ],
        "vi": [
          "Tin nổi bật được đề xuất",
          "Tin bạn có thể thích",
          "Tin được đề xuất"
        ]
      },
      "version": "1.3.0",
      "fixture": "suggested-stories",
      "enabled": true
    }
  ]
};
