// 리딩 리포트용 원서 목록 (원장님 워크북 시리즈 6개)
// lexile: 출판사·도서관 자료에서 확인된 값만 적었어요. 모르는 책은 null → 시리즈 범위로 보여 줘요.

export const STEPS = [
  { n: 1, name: '입문', desc: '낱말과 아주 짧은 문장' },
  { n: 2, name: '기초', desc: '쉬운 문장으로 된 이야기책' },
  { n: 3, name: '초급', desc: '장이 나뉜 짧은 챕터북' },
  { n: 4, name: '중급', desc: '줄거리가 긴 동화와 소설' },
  { n: 5, name: '고급', desc: '소설과 다양한 정보 글' },
];

// books: 원장님 워크북 순서(쉬운 책부터). words·qs는 워크북 단어표·하브루타 질문에서 뽑았어요.
export const SERIES = [
 {
  "id": "biscuit",
  "name": "Biscuit",
  "step": 1,
  "range": "150~310L",
  "writing": "Sentence Builder 따라 쓰기 · Unscramble 문장 배열하기",
  "fromWorkbook": true,
  "books": [
   {
    "title": "Biscuit Feeds the Pets",
    "lexile": "230L",
    "words": [
     "feed",
     "kitten",
     "puppy",
     "bowl",
     "ready"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you helped Mrs. Gray, which pet would you feed? (Mrs. Gray를 돕는다면 어떤 동물에게 먹이를 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "How do you help at home? (집에서 어떻게 도와요?)"
     },
     {
      "tag": "종합",
      "q": "Why is it important to feed pets on time? (반려동물에게 제때 먹이를 주는 것은 왜 중요할까요?)"
     }
    ]
   },
   {
    "title": "Biscuit Visits the Big City",
    "lexile": "230L",
    "words": [
     "city",
     "building",
     "people",
     "visit",
     "fountain",
     "everyone"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you see in the big city? (큰 도시에 가면 무엇을 보고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "Where do you go with your family? (가족과 어디에 가요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit need to stay close? (Biscuit은 왜 가까이 붙어 있어야 했을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit and the Great Fall Day",
    "lexile": "250L",
    "words": [
     "fall",
     "great",
     "apple",
     "basket",
     "caterpillar",
     "squirrel"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you do on a fall day? (가을날에 무엇을 하고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "What fruit do you like to pick? (어떤 과일을 따 보고 싶어요?)"
     },
     {
      "tag": "종합",
      "q": "How did friends help fill the basket? (친구들은 바구니를 채우는 걸 어떻게 도왔을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit's Snow Day Race",
    "lexile": "220L",
    "words": [
     "snow",
     "build",
     "shovel",
     "ready",
     "hold on",
     "treat"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you had a sled, where would you go? (썰매가 있다면 어디로 타고 갈래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like to do on a snow day? (눈 오는 날 무엇을 하고 싶어요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit jump on the sled? (Biscuit은 왜 썰매에 올라탔을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit and the Big Parade!",
    "lexile": "230L",
    "words": [
     "parade",
     "march",
     "fire truck",
     "firefighter",
     "juggler",
     "balloon"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were in a parade, what would you do? (퍼레이드에 나간다면 무엇을 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like to watch? (무엇을 구경하는 게 좋아요?)"
     },
     {
      "tag": "종합",
      "q": "How did Biscuit help at the parade? (Biscuit은 퍼레이드에서 어떻게 도움이 되었나요?)"
     }
    ]
   },
   {
    "title": "Biscuit in the Garden",
    "lexile": "250L",
    "words": [
     "garden",
     "visit",
     "flower",
     "plant",
     "butterfly",
     "hungry"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you plant in a garden? (정원에 무엇을 심고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "What do you see outside your house? (집 밖에서 무엇을 볼 수 있어요?)"
     },
     {
      "tag": "종합",
      "q": "Why did the little birds need seeds? (작은 새들은 왜 씨앗이 필요했을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit",
    "lexile": "190L",
    "words": [
     "snack",
     "hear",
     "story",
     "blanket",
     "tuck in",
     "sleepy"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were Biscuit, what would you want before bed? (내가 Biscuit이라면 자기 전에 무엇을 원할까요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do before you go to bed? (자기 전에 무엇을 해요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit want so many things? (Biscuit은 왜 이렇게 많은 걸 원했을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit Finds a Friend",
    "lexile": "210L",
    "words": [
     "bone",
     "duck",
     "lost",
     "bring",
     "shake",
     "good-bye"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you found a lost duck, what would you do? (길 잃은 오리를 찾으면 어떻게 할래요?)"
     },
     {
      "tag": "적용",
      "q": "How do you make a new friend? (새 친구를 어떻게 사귀어요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit bring the duck back to the pond? (Biscuit은 왜 오리를 연못에 데려다주었을까요?)"
     }
    ]
   },
   {
    "title": "Bathtime for Biscuit",
    "lexile": "150L",
    "words": [
     "bath",
     "clean",
     "climb",
     "sprinkler",
     "flower bed",
     "towel"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were Biscuit, where would you hide? (내가 Biscuit이라면 어디에 숨을래요?)"
     },
     {
      "tag": "적용",
      "q": "Do you like bath time? Why? (목욕 시간을 좋아해요? 왜요?)"
     },
     {
      "tag": "종합",
      "q": "Why didn't Biscuit want a bath? (Biscuit은 왜 목욕하기 싫었을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit's New Trick",
    "lexile": "160L",
    "words": [
     "learn",
     "trick",
     "fetch",
     "ready",
     "roll over",
     "bring back"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What new trick would you teach Biscuit? (Biscuit에게 어떤 새 재주를 가르쳐 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "What new thing did you learn? (내가 새로 배운 것은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "How did Biscuit learn the trick in the end? (Biscuit은 결국 어떻게 재주를 배웠나요?)"
     }
    ]
   },
   {
    "title": "Biscuit Goes to School",
    "lexile": "160L",
    "words": [
     "stay",
     "pond",
     "story",
     "snack",
     "teacher",
     "class"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If your pet came to school, what would happen? (내 반려동물이 학교에 오면 어떤 일이 생길까요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like at school? (학교에서 무엇이 좋아요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit go to school? (Biscuit은 왜 학교에 갔을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit Wins a Prize",
    "lexile": "190L",
    "words": [
     "pet show",
     "prize",
     "sweet",
     "hold still",
     "roll over",
     "judge"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What prize would you give Biscuit? (Biscuit에게 어떤 상을 주고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "When did you do your best? (내가 최선을 다했던 때는 언제예요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit get a prize? (Biscuit은 왜 상을 받았을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit's Big Friend",
    "lexile": "250L",
    "words": [
     "carry",
     "stick",
     "tug",
     "dish",
     "fetch",
     "fence"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you play with a big friend? (몸집이 큰 친구와 무엇을 하고 놀래요?)"
     },
     {
      "tag": "적용",
      "q": "What can you do well? (내가 잘하는 것은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Biscuit is small. Can he still be a good friend? Why? (Biscuit은 작아요. 그래도 좋은 친구가 될 수 있을까요? 왜요?)"
     }
    ]
   },
   {
    "title": "Biscuit Visits the Firehouse",
    "lexile": "310L",
    "words": [
     "firehouse",
     "firefighter",
     "shiny",
     "helmet",
     "fire truck",
     "ladder"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were a firefighter, what would you do? (내가 소방관이라면 무엇을 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you want to be? (나중에 무엇이 되고 싶어요?)"
     },
     {
      "tag": "종합",
      "q": "Why are firefighters important? (소방관은 왜 중요할까요?)"
     }
    ]
   },
   {
    "title": "Biscuit and the Baby",
    "lexile": "170L",
    "words": [
     "quiet",
     "rattle",
     "bunny",
     "still",
     "blanket",
     "booties"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you give the baby? (아기에게 무엇을 주고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "How do you act when a baby is sleeping? (아기가 잘 때 어떻게 행동해요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Biscuit have to wait to meet the baby? (Biscuit은 왜 아기를 만나기까지 기다려야 했을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit's Day at the Farm",
    "lexile": "260L",
    "words": [
     "farm",
     "feed",
     "pigpen",
     "empty",
     "piglet",
     "sheep"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Which farm animal would you take care of? (어떤 농장 동물을 돌보고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "What animal have you seen on a farm? (농장에서 본 동물은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "How did Biscuit help on the farm? (Biscuit은 농장에서 어떻게 도왔나요?)"
     }
    ]
   },
   {
    "title": "Biscuit Plays Ball",
    "lexile": "180L",
    "words": [
     "begin",
     "watch",
     "play ball",
     "can't",
     "again",
     "come back"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were Biscuit, what would you do with the ball? (내가 Biscuit이라면 공으로 무엇을 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What game do you like to play? (어떤 놀이를 좋아해요?)"
     },
     {
      "tag": "종합",
      "q": "Why couldn't Biscuit play ball? (Biscuit은 왜 공놀이에 끼지 못했을까요?)"
     }
    ]
   },
   {
    "title": "Biscuit Goes Camping",
    "lexile": "230L",
    "words": [
     "camping",
     "flashlight",
     "blanket",
     "firefly",
     "curl up",
     "perfect"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you take on a camping trip? (캠핑을 간다면 무엇을 챙길래요?)"
     },
     {
      "tag": "적용",
      "q": "What sounds do you hear at night? (밤에 어떤 소리가 들려요?)"
     },
     {
      "tag": "종합",
      "q": "Why was the rain okay in the end? (마지막에 비가 와도 괜찮았던 이유는 뭘까요?)"
     }
    ]
   },
   {
    "title": "Biscuit Loves the Library",
    "lexile": "230L",
    "words": [
     "special",
     "library",
     "dinosaur",
     "puppet",
     "listen",
     "librarian"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What book would you read to Biscuit? (Biscuit에게 어떤 책을 읽어 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "What kind of books do you like? (어떤 책을 좋아해요?)"
     },
     {
      "tag": "종합",
      "q": "Why is the library a special place? (도서관은 왜 특별한 곳일까요?)"
     }
    ]
   },
   {
    "title": "Biscuit and the Lost Teddy Bear",
    "lexile": "210L",
    "words": [
     "butterfly",
     "teddy bear",
     "someone",
     "lose",
     "truck",
     "box"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you lost your teddy bear, how would you feel? (내 곰 인형을 잃어버리면 어떤 기분일까요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do when you find something lost? (잃어버린 물건을 찾으면 어떻게 해요?)"
     },
     {
      "tag": "종합",
      "q": "How did Biscuit find the owner? (Biscuit은 주인을 어떻게 찾았나요?)"
     }
    ]
   }
  ]
 },
 {
  "id": "elephant-piggie",
  "name": "Elephant & Piggie",
  "step": 1,
  "range": "BR~330L",
  "writing": "Build a Question 블록으로 질문 만들기 · Book Report",
  "fromWorkbook": true,
  "books": [
   {
    "title": "I Am Invited to a Party!",
    "lexile": null,
    "words": [
     "invite",
     "party",
     "never",
     "splash",
     "costume",
     "surprise"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you wear to a party? (파티에 무엇을 입고 갈래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do at a party? (파티에서 무엇을 해요?)"
     },
     {
      "tag": "종합",
      "q": "Why does Gerald want to be ready for every party? (Gerald는 왜 모든 파티에 맞게 준비하고 싶었을까요?)"
     }
    ]
   },
   {
    "title": "I Love My New Toy!",
    "lexile": null,
    "words": [
     "throw",
     "idea",
     "mad",
     "care",
     "cool",
     "snap"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If your friend broke your toy, what would you say? (친구가 내 장난감을 망가뜨리면 뭐라고 말할래요?)"
     },
     {
      "tag": "적용",
      "q": "What is your favorite toy? (가장 좋아하는 장난감은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Why is a friend more important than a toy? (왜 장난감보다 친구가 더 소중할까요?)"
     }
    ]
   },
   {
    "title": "Today I Will Fly!",
    "lexile": null,
    "words": [
     "never",
     "need",
     "today",
     "tomorrow",
     "again",
     "lunch"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you could fly, where would you go? (날 수 있다면 어디로 갈래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you want to try again and again? (계속 다시 해 보고 싶은 것은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Piggie did not give up. Is that good? Why? (Piggie는 포기하지 않았어요. 좋은 걸까요? 왜요?)"
     }
    ]
   },
   {
    "title": "Listen to My Trumpet!",
    "lexile": null,
    "words": [
     "trumpet",
     "listen",
     "music",
     "better",
     "finish",
     "shiny"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you played the trumpet, what song would you play? (트럼펫을 분다면 어떤 노래를 불래요?)"
     },
     {
      "tag": "적용",
      "q": "What can you play or do well? (내가 잘하는 것은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Gerald told the truth kindly. How can we tell the truth kindly? (Gerald는 친절하게 사실을 말했어요. 어떻게 하면 친절하게 말할 수 있을까요?)"
     }
    ]
   },
   {
    "title": "Are You Ready to Play Outside?",
    "lexile": "140L",
    "words": [
     "ready",
     "outside",
     "everything",
     "rain",
     "pour",
     "plan"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you do on a rainy day? (비 오는 날 무엇을 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like to play outside? (밖에서 무엇을 하고 놀고 싶어요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Piggie become happy in the rain? (Piggie는 왜 빗속에서 행복해졌을까요?)"
     }
    ]
   },
   {
    "title": "Pigs Make Me Sneeze!",
    "lexile": null,
    "words": [
     "sneeze",
     "okay",
     "softly",
     "apart",
     "forever",
     "doctor"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were Gerald, what would you do? (내가 Gerald라면 어떻게 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do when you have a cold? (감기에 걸리면 어떻게 해요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Gerald think he must stay away from Piggie? (Gerald는 왜 Piggie와 떨어져야 한다고 생각했을까요?)"
     }
    ]
   },
   {
    "title": "Happy Pig Day!",
    "lexile": "170L",
    "words": [
     "party",
     "sing",
     "dance",
     "trunk",
     "ears",
     "everyone"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you made a special day, what day would it be? (나만의 특별한 날을 만든다면 무슨 날일까요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do on your favorite day? (가장 좋아하는 날에 무엇을 해요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Gerald feel sad at first? (Gerald는 왜 처음에 슬펐을까요?)"
     }
    ]
   },
   {
    "title": "I Really Like Slop!",
    "lexile": null,
    "words": [
     "slop",
     "yummy",
     "culture",
     "smell",
     "taste",
     "spicy"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What food would you make for your friend? (친구를 위해 어떤 음식을 만들어 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "What food don't you like? (내가 싫어하는 음식은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Gerald try the slop? (Gerald는 왜 slop을 먹어 봤을까요?)"
     }
    ]
   },
   {
    "title": "I Am Going!",
    "lexile": null,
    "words": [
     "yesterday",
     "cannot",
     "silly",
     "sorry",
     "later",
     "tomorrow"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If your friend said 'I am going', what would you say? (친구가 '나 갈래'라고 하면 뭐라고 말할래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like to do with your friend? (친구와 무엇을 하는 게 좋아요?)"
     },
     {
      "tag": "종합",
      "q": "Why was Gerald so upset? (Gerald는 왜 그렇게 속상했을까요?)"
     }
    ]
   },
   {
    "title": "Can I Play Too?",
    "lexile": "180L",
    "words": [
     "throw",
     "arm",
     "snake",
     "idea",
     "need"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "How would you play catch with Snake? (뱀과 어떻게 공놀이를 할래요?)"
     },
     {
      "tag": "적용",
      "q": "Who do you play with at school? (학교에서 누구와 놀아요?)"
     },
     {
      "tag": "종합",
      "q": "How did they find a way to play together? (친구들은 어떻게 함께 노는 방법을 찾았을까요?)"
     }
    ]
   },
   {
    "title": "I Will Take a Nap!",
    "lexile": null,
    "words": [
     "rested",
     "dream",
     "special",
     "buddy",
     "snore",
     "turnip"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you dream about? (어떤 꿈을 꾸고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "What do you do when you are tired? (피곤할 때 무엇을 해요?)"
     },
     {
      "tag": "종합",
      "q": "Why couldn't Gerald sleep at first? (Gerald는 왜 처음에 잠을 못 잤을까요?)"
     }
    ]
   },
   {
    "title": "We Are in a Book!",
    "lexile": "200L",
    "words": [
     "thank",
     "someone",
     "monster",
     "reader",
     "read",
     "cool"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you were in a book, what would you do? (내가 책 속에 있다면 무엇을 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What word would you make the reader say? (독자에게 어떤 말을 하게 하고 싶어요?)"
     },
     {
      "tag": "종합",
      "q": "Why were Gerald and Piggie sad when the book was ending? (책이 끝나 갈 때 Gerald와 Piggie는 왜 슬펐을까요?)"
     }
    ]
   },
   {
    "title": "I Will Surprise My Friend!",
    "lexile": null,
    "words": [
     "surprise",
     "each other",
     "cliff",
     "giant",
     "monster",
     "hungry"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "How would you surprise your friend? (친구를 어떻게 깜짝 놀라게 할래요?)"
     },
     {
      "tag": "적용",
      "q": "When were you surprised? (내가 깜짝 놀랐던 때는 언제예요?)"
     },
     {
      "tag": "종합",
      "q": "Why did they both get worried? (둘은 왜 모두 걱정하게 되었을까요?)"
     }
    ]
   },
   {
    "title": "Waiting Is Not Easy!",
    "lexile": null,
    "words": [
     "pretty",
     "share",
     "worth",
     "waste",
     "whole",
     "sunrise"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What do you think the surprise was? (깜짝 선물은 무엇이었을 것 같아요?)"
     },
     {
      "tag": "적용",
      "q": "When was it hard to wait? (기다리기 힘들었던 때는 언제예요?)"
     },
     {
      "tag": "종합",
      "q": "Was it good to wait? Why? (기다리길 잘했을까요? 왜요?)"
     }
    ]
   },
   {
    "title": "There Is a Bird on Your Head!",
    "lexile": null,
    "words": [
     "nest",
     "afraid",
     "egg",
     "gone",
     "hatch",
     "chick"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If a bird made a nest on your head, what would you do? (새가 내 머리에 둥지를 지으면 어떻게 할래요?)"
     },
     {
      "tag": "적용",
      "q": "What animal do you like? (좋아하는 동물은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "How did Gerald get the birds off his head? (Gerald는 어떻게 머리 위의 새들을 내려가게 했나요?)"
     }
    ]
   },
   {
    "title": "Elephants Cannot Dance!",
    "lexile": "150L",
    "words": [
     "dance",
     "teach",
     "learn",
     "count",
     "late",
     "lift"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What dance would you teach Gerald? (Gerald에게 어떤 춤을 가르쳐 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "What is hard for you to do? (나에게 어려운 일은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Gerald danced in his own way. Is that okay? Why? (Gerald는 자기만의 방식으로 춤췄어요. 괜찮을까요? 왜요?)"
     }
    ]
   },
   {
    "title": "Should I Share My Ice Cream?",
    "lexile": null,
    "words": [
     "ice cream",
     "best friend",
     "flavor",
     "wrong",
     "easy",
     "cheer up"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you had one ice cream, would you share it? (아이스크림이 하나 있다면 나눠 줄래요?)"
     },
     {
      "tag": "적용",
      "q": "What did you share with a friend? (친구와 무엇을 나눠 봤어요?)"
     },
     {
      "tag": "종합",
      "q": "Why did Gerald wait too long? (Gerald는 왜 너무 오래 고민했을까요?)"
     }
    ]
   },
   {
    "title": "I'm a Frog!",
    "lexile": null,
    "words": [
     "frog",
     "learn",
     "become",
     "minute",
     "ago",
     "grown-up"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What animal would you like to pretend to be? (어떤 동물 흉내를 내 보고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "What do you like to pretend? (어떤 흉내 놀이를 좋아해요?)"
     },
     {
      "tag": "종합",
      "q": "Why was Gerald worried about becoming a frog? (Gerald는 왜 개구리가 될까 봐 걱정했을까요?)"
     }
    ]
   },
   {
    "title": "I Broke My Trunk!",
    "lexile": null,
    "words": [
     "trunk",
     "break",
     "happen",
     "idea",
     "heavy",
     "proud"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What do you think will happen to Piggie? (Piggie에게 무슨 일이 생길 것 같아요?)"
     },
     {
      "tag": "적용",
      "q": "Have you ever been hurt? What happened? (다친 적이 있나요? 어떻게 된 일이에요?)"
     },
     {
      "tag": "종합",
      "q": "Why was Gerald's story so long? (Gerald의 이야기는 왜 그렇게 길었을까요?)"
     }
    ]
   },
   {
    "title": "My New Friend Is So Fun!",
    "lexile": null,
    "words": [
     "meet",
     "nice",
     "super",
     "lose",
     "drawing",
     "cover"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you met a new friend, what would you play? (새 친구를 만나면 무엇을 하고 놀래요?)"
     },
     {
      "tag": "적용",
      "q": "How do you feel when your friend plays with others? (친구가 다른 친구와 놀면 어떤 기분이에요?)"
     },
     {
      "tag": "종합",
      "q": "Why were Gerald and Snake worried? (Gerald와 Snake는 왜 걱정했을까요?)"
     }
    ]
   },
   {
    "title": "Watch Me Throw the Ball!",
    "lexile": null,
    "words": [
     "throw",
     "secret",
     "skill",
     "practice",
     "power",
     "world"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you threw a ball, where would it go? (내가 공을 던지면 어디로 날아갈까요?)"
     },
     {
      "tag": "적용",
      "q": "What sport do you like? (좋아하는 운동은 뭐예요?)"
     },
     {
      "tag": "종합",
      "q": "Piggie had fun even when she didn't throw well. Why? (Piggie는 잘 못 던져도 즐거웠어요. 왜 그럴까요?)"
     }
    ]
   },
   {
    "title": "Let's Go for a Drive!",
    "lexile": null,
    "words": [
     "great",
     "idea",
     "plan",
     "sunny",
     "sunglasses",
     "umbrella"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Where would you go on a drive? (드라이브를 간다면 어디로 갈래요?)"
     },
     {
      "tag": "적용",
      "q": "What do you need for a trip? (여행에 무엇이 필요해요?)"
     },
     {
      "tag": "종합",
      "q": "Why didn't they go for a drive? (둘은 왜 드라이브를 가지 못했을까요?)"
     }
    ]
   },
   {
    "title": "The Thank You Book",
    "lexile": "330L",
    "words": [
     "thankful",
     "everyone",
     "important",
     "forget",
     "welcome",
     "reader"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Who would you say thank you to? (누구에게 고맙다고 말하고 싶어요?)"
     },
     {
      "tag": "적용",
      "q": "When do you say thank you? (언제 고맙다고 말해요?)"
     },
     {
      "tag": "종합",
      "q": "Why is it important to say thank you? (고맙다고 말하는 것은 왜 중요할까요?)"
     }
    ]
   }
  ]
 },
 {
  "id": "fly-guy",
  "name": "Fly Guy",
  "step": 2,
  "range": "270~530L",
  "writing": "My Question 질문 만들기 · 다음 내용 예측해 쓰기",
  "fromWorkbook": true,
  "books": [
   {
    "title": "I Spy Fly Guy!",
    "lexile": "310L",
    "words": [
     "outside",
     "garbage",
     "garbageman",
     "always",
     "zillion",
     "forever"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How many flies answered Buzz?"
     },
     {
      "tag": "적용",
      "q": "When did you feel sad?"
     },
     {
      "tag": "적용",
      "q": "What made you feel better?"
     }
    ]
   },
   {
    "title": "Fly Guy Meets Fly Girl!",
    "lexile": "310L",
    "words": [
     "fountain",
     "chasing",
     "grosser",
     "side by side",
     "be friends"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did Buzz and Fly Guy feel at first?"
     },
     {
      "tag": "생각",
      "q": "How did Fly Guy and Fly Girl sit?"
     },
     {
      "tag": "적용",
      "q": "What do you like to share?"
     }
    ]
   },
   {
    "title": "Fly High, Fly Guy!",
    "lexile": "270L",
    "words": [
     "road trip",
     "picnic",
     "hit the road",
     "fun park"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why did Fly Guy have to stay home?"
     },
     {
      "tag": "생각",
      "q": "Why did the family stop?"
     },
     {
      "tag": "상상",
      "q": "What should you do if you get lost?"
     }
    ]
   },
   {
    "title": "Shoo, Fly Guy!",
    "lexile": "410L",
    "words": [
     "himself",
     "best of all",
     "favorite",
     "roadkill",
     "hamburger",
     "something"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "Where are you?"
     },
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why did Fly Guy fly off?"
     },
     {
      "tag": "생각",
      "q": "How did Fly Guy feel?"
     }
    ]
   },
   {
    "title": "Prince Fly Guy",
    "lexile": null,
    "words": [
     "fairy tale",
     "pig herder",
     "instead of"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did Buzz start his story?"
     },
     {
      "tag": "생각",
      "q": "How did the prince get to the castle at last?"
     },
     {
      "tag": "생각",
      "q": "How did Fly Guy feel about the giant?"
     }
    ]
   },
   {
    "title": "Fly Guy's Amazing Tricks",
    "lexile": null,
    "words": [
     "amazing",
     "backstroke",
     "dinner table",
     "outside",
     "garbage can",
     "high five"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why didn’t Fly Guy stop?"
     },
     {
      "tag": "생각",
      "q": "Why did Fly Guy do his tricks?"
     },
     {
      "tag": "상상",
      "q": "What would you do if someone was mean to you?"
     }
    ]
   },
   {
    "title": "Hooray for Fly Guy!",
    "lexile": "270L",
    "words": [
     "football",
     "quarterback",
     "touchdown",
     "worried",
     "secret play",
     "straight"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did Fly Guy feel?"
     },
     {
      "tag": "생각",
      "q": "How much time was left in the game?"
     },
     {
      "tag": "생각",
      "q": "Why is teamwork important?"
     }
    ]
   },
   {
    "title": "There Was an Old Lady Who Swallowed Fly Guy",
    "lexile": null,
    "words": [
     "deep dark",
     "about to",
     "everyone",
     "ever after"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did the story end?"
     },
     {
      "tag": "상상",
      "q": "What would be a happy ending?"
     },
     {
      "tag": "상상",
      "q": "Who would you want to help?"
     }
    ]
   },
   {
    "title": "Hi! Fly Guy",
    "lexile": "380L",
    "words": [
     "surprised",
     "looking for",
     "contest",
     "swatter",
     "amazing",
     "friendship"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did the fly feel in the jar?"
     },
     {
      "tag": "생각",
      "q": "How was Fly Guy at lunch?"
     },
     {
      "tag": "생각",
      "q": "How high did Fly Guy fly?"
     }
    ]
   },
   {
    "title": "Fly Guy and the Frankenfly",
    "lexile": null,
    "words": [
     "wake up",
     "laboratory",
     "bad dream",
     "a piece of",
     "painting",
     "best friend"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why did Buzz wake up?"
     },
     {
      "tag": "적용",
      "q": "Who is your best friend?"
     },
     {
      "tag": "적용",
      "q": "What do you do together?"
     }
    ]
   },
   {
    "title": "A Pet for Fly Guy",
    "lexile": "370L",
    "words": [
     "smartest",
     "together",
     "everyone",
     "pet shop",
     "one thing",
     "the whole"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you have to do with a pet?"
     },
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why didn’t Fly Guy pick the worm?"
     },
     {
      "tag": "생각",
      "q": "Why is he or she a good friend?"
     }
    ]
   },
   {
    "title": "Buzz Boy and Fly Guy",
    "lexile": "380L",
    "words": [
     "surprised",
     "superhero",
     "adventure",
     "skeleton",
     "sleeping",
     "superstrength"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How can we solve it?"
     },
     {
      "tag": "적용",
      "q": "What is a problem in your town?"
     }
    ]
   },
   {
    "title": "Super Fly Guy",
    "lexile": "360L",
    "words": [
     "lunchroom",
     "lunch lady",
     "reading",
     "phonics",
     "lunchtime",
     "children"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why did Roz think the fly was smart?"
     },
     {
      "tag": "생각",
      "q": "How was Fly Guy at the end?"
     },
     {
      "tag": "적용",
      "q": "Who is a helper at your school?"
     }
    ]
   },
   {
    "title": "Fly Guy's Ninja Christmas",
    "lexile": "460L",
    "words": [
     "Christmas",
     "each other",
     "fireplace",
     "living room",
     "tear into"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why couldn’t Fly Guy sleep?"
     },
     {
      "tag": "적용",
      "q": "What is the best present you ever got?"
     },
     {
      "tag": "적용",
      "q": "Who gave it to you?"
     }
    ]
   },
   {
    "title": "There's a Fly Guy in My Soup",
    "lexile": null,
    "words": [
     "trash can",
     "at last",
     "set down",
     "in front of",
     "go flying",
     "rotten egg"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why couldn’t Fly Guy go to the restaurant?"
     },
     {
      "tag": "적용",
      "q": "Have you ever made a big mess?"
     },
     {
      "tag": "적용",
      "q": "How did you clean it up?"
     }
    ]
   },
   {
    "title": "Fly Guy's Big Family",
    "lexile": null,
    "words": [
     "surprise party",
     "neighborhood",
     "phone call",
     "fly swatter",
     "thousands",
     "baby photo"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "Why did the fly look worried?"
     },
     {
      "tag": "생각",
      "q": "How did Mom and Dad feel?"
     },
     {
      "tag": "적용",
      "q": "Have you ever had a surprise party?"
     }
    ]
   },
   {
    "title": "Fly Guy vs. the Fly Swatter!",
    "lexile": null,
    "words": [
     "breakfast",
     "field trip",
     "flyswatter",
     "bad news",
     "tour guide",
     "art project"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did the class go to the factory?"
     },
     {
      "tag": "생각",
      "q": "How did Fly Guy help the little fly?"
     },
     {
      "tag": "적용",
      "q": "When did you help someone?"
     }
    ]
   },
   {
    "title": "Fly Guy and the Alienzz",
    "lexile": null,
    "words": [
     "solid-gold",
     "spaceship",
     "ray beam",
     "fireball",
     "fireproof",
     "each other"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How did Buzz make the aliens?"
     },
     {
      "tag": "생각",
      "q": "Why didn’t the fireballs hurt the spaceship?"
     },
     {
      "tag": "생각",
      "q": "Why did Buzz want to make a sequel?"
     }
    ]
   },
   {
    "title": "Diary of a Fly",
    "lexile": null,
    "words": [
     "flight plan",
     "magnifying",
     "regurgitated",
     "food chain",
     "own room",
     "babysitter"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What will happen next?"
     },
     {
      "tag": "생각",
      "q": "How does the fly feel?"
     },
     {
      "tag": "생각",
      "q": "How did the fly's school picture come out?"
     },
     {
      "tag": "생각",
      "q": "How many flies were stuck to the flypaper?"
     }
    ]
   }
  ]
 },
 {
  "id": "froggy",
  "name": "Froggy",
  "step": 2,
  "range": "300~600L",
  "writing": "Book Report 쓰기 (처음 · 중간 · 끝)",
  "fromWorkbook": true,
  "books": [
   {
    "title": "Froggy Gets Dressed",
    "lexile": "300L",
    "words": [
     "wake up",
     "supposed to",
     "button up",
     "reach up",
     "pull off",
     "long johns"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you put on before you play in the snow?"
     },
     {
      "tag": "상상",
      "q": "How would you feel if you were Froggy?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy want to go outside?"
     },
     {
      "tag": "생각",
      "q": "Why did his mother tell him to go back to sleep?"
     }
    ]
   },
   {
    "title": "Froggy Rides a Bike",
    "lexile": null,
    "words": [
     "gleamed",
     "flopped",
     "pedaled",
     "expensive",
     "gathered",
     "wheelies"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you like to get as a present?"
     },
     {
      "tag": "상상",
      "q": "What color bike would you choose?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy have to go back to his bedroom?"
     },
     {
      "tag": "생각",
      "q": "How fast did Froggy pedal in his dream?"
     }
    ]
   },
   {
    "title": "Let's Go, Froggy!",
    "lexile": null,
    "words": [
     "bike trip",
     "get ready",
     "button up",
     "cookie jar",
     "kitchen table",
     "trading card"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you like to do on a warm day?"
     },
     {
      "tag": "상상",
      "q": "What would you take on a bike trip?"
     },
     {
      "tag": "생각",
      "q": "Why did it take so long to go?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy take a bite of the peach?"
     }
    ]
   },
   {
    "title": "Froggy Learns to Swim",
    "lexile": null,
    "words": [
     "parents",
     "swimmers",
     "flippers",
     "happened",
     "underwater",
     "bathing suit"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you like to do on a hot day?"
     },
     {
      "tag": "적용",
      "q": "What do you need when you go swimming?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy’s mother say it was a great day for a swim?"
     },
     {
      "tag": "생각",
      "q": "How high did Froggy swing?"
     }
    ]
   },
   {
    "title": "Froggy Plays Soccer",
    "lexile": "440L",
    "words": [
     "underwear",
     "assistant",
     "cartwheels",
     "daisies",
     "halftime",
     "unguarded"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you do before a big game or a test?"
     },
     {
      "tag": "적용",
      "q": "What sport do you like to play?"
     },
     {
      "tag": "생각",
      "q": "Why couldn’t Froggy sleep?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy’s dad think Froggy was great at defense?"
     }
    ]
   },
   {
    "title": "Froggy's First Kiss",
    "lexile": null,
    "words": [
     "wandered",
     "attention",
     "caterpillars",
     "tetherball",
     "classmates",
     "girlfriend"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you like about Valentine’s Day?"
     },
     {
      "tag": "적용",
      "q": "What treat do you like to share with friends?"
     },
     {
      "tag": "생각",
      "q": "Why did Miss Witherspoon call Froggy?"
     },
     {
      "tag": "생각",
      "q": "How did Froggy feel inside when Frogilina smiled at him?"
     }
    ]
   },
   {
    "title": "Froggy Gets a Doggy",
    "lexile": "500L",
    "words": [
     "clean up",
     "go bananas",
     "roll over",
     "knock over",
     "birdbath",
     "underwear"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What pet would you like to have?"
     },
     {
      "tag": "적용",
      "q": "Do you want a dog or a bunny? Why?"
     },
     {
      "tag": "생각",
      "q": "Why couldn’t Froggy have a dog?"
     },
     {
      "tag": "생각",
      "q": "Why did Mom want a bunny?"
     }
    ]
   },
   {
    "title": "Froggy's Sleepover",
    "lexile": null,
    "words": [
     "sleeping bag",
     "toy chest",
     "bump into",
     "knock over",
     "tummy ache",
     "fall asleep"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you pack for a sleepover?"
     },
     {
      "tag": "적용",
      "q": "What do you need to go to sleep?"
     },
     {
      "tag": "생각",
      "q": "Why was Froggy singing on his way home?"
     },
     {
      "tag": "생각",
      "q": "How did Froggy take his sack to Max’s?"
     }
    ]
   },
   {
    "title": "Froggy's Day with Dad",
    "lexile": null,
    "words": [
     "bumper boat",
     "upside down",
     "batting cage",
     "hole in one",
     "knock down"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you make for your dad?"
     },
     {
      "tag": "상상",
      "q": "What would you do for your dad on Father’s Day?"
     },
     {
      "tag": "생각",
      "q": "Why couldn’t Froggy play real golf?"
     },
     {
      "tag": "생각",
      "q": "Why did Dad say Froggy could play miniature golf?"
     }
    ]
   },
   {
    "title": "Froggy's Baby Sister",
    "lexile": null,
    "words": [
     "hop out of",
     "sit still",
     "doze off",
     "take care of",
     "grow in",
     "lift up"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you do when you have to wait for something?"
     },
     {
      "tag": "상상",
      "q": "How would you feel if you had a baby sister?"
     },
     {
      "tag": "생각",
      "q": "How did Mom and Dad go to the hospital?"
     },
     {
      "tag": "생각",
      "q": "Why did Dad take Mom to the hospital?"
     }
    ]
   },
   {
    "title": "Froggy Goes to the Doctor",
    "lexile": null,
    "words": [
     "principal",
     "unbuttoned",
     "pillowcase",
     "safety pins",
     "temperature",
     "stethoscope"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "How do you feel when you wait for a long time?"
     },
     {
      "tag": "적용",
      "q": "How do you feel when you go to the doctor?"
     },
     {
      "tag": "생각",
      "q": "Why was Froggy happy when he woke up?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy try to make a muscle?"
     }
    ]
   },
   {
    "title": "Froggy Goes to School",
    "lexile": "490L",
    "words": [
     "underwear",
     "name tag",
     "attention",
     "principal",
     "lunch box",
     "baseball cap"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you do on the first day of school?"
     },
     {
      "tag": "적용",
      "q": "How do you feel on the first day of school?"
     },
     {
      "tag": "생각",
      "q": "Why did everybody laugh at Froggy on the bus?"
     },
     {
      "tag": "생각",
      "q": "How did Froggy go down the hall?"
     }
    ]
   },
   {
    "title": "Froggy Plays in the Band",
    "lexile": null,
    "words": [
     "remember",
     "practice",
     "playground",
     "especially",
     "knock down",
     "pile on"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What instrument would you like to play?"
     },
     {
      "tag": "상상",
      "q": "What would you name your band?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy go up to the attic?"
     },
     {
      "tag": "생각",
      "q": "How long did Froggy’s band practice?"
     }
    ]
   },
   {
    "title": "Froggy Eats Out",
    "lexile": "510L",
    "words": [
     "anniversary",
     "bow tie",
     "tablecloths",
     "embarrassed",
     "tablecloth",
     "leapfrogged"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you wear when you go to a fancy restaurant?"
     },
     {
      "tag": "적용",
      "q": "What do you do before you go to a special place?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy look in the cabinet, the fridge, and the oven?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy have to get dressed up?"
     }
    ]
   },
   {
    "title": "Froggy's Best Babysitter",
    "lexile": "600L",
    "words": [
     "babysitter",
     "anniversary",
     "cell phone",
     "boyfriend",
     "listen in",
     "swoop up"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you eat for breakfast?"
     },
     {
      "tag": "적용",
      "q": "Have you ever had a babysitter? How was it?"
     },
     {
      "tag": "생각",
      "q": "Why were Mom and Dad going away?"
     },
     {
      "tag": "생각",
      "q": "How long were Mom and Dad going to stay in the city?"
     }
    ]
   },
   {
    "title": "Froggy Goes to Camp",
    "lexile": null,
    "words": [
     "sleeping bag",
     "turn around",
     "slide off",
     "dining hall",
     "life jacket",
     "squirt gun"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you take to camp?"
     },
     {
      "tag": "상상",
      "q": "How would you feel on your first day at camp?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy bump his head?"
     },
     {
      "tag": "생각",
      "q": "Why did they jump in the lake?"
     }
    ]
   },
   {
    "title": "Froggy Bakes a Cake",
    "lexile": null,
    "words": [
     "birthday",
     "mud pie",
     "climb up",
     "baking powder",
     "knock over",
     "celebrate"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you want to make by yourself?"
     },
     {
      "tag": "적용",
      "q": "What do you do to get ready for a party?"
     },
     {
      "tag": "생각",
      "q": "How many eggs did Froggy break?"
     },
     {
      "tag": "생각",
      "q": "How many eggs did Froggy crack into the bowl?"
     }
    ]
   },
   {
    "title": "Froggy Goes to Hawaii",
    "lexile": null,
    "words": [
     "bathing suit",
     "sit still",
     "knock down",
     "waterfall",
     "binoculars",
     "coral reef"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you pack when you go on a trip?"
     },
     {
      "tag": "상상",
      "q": "What would you like to do in Hawaii?"
     },
     {
      "tag": "생각",
      "q": "How did they go to the airport?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy go back to his room?"
     }
    ]
   },
   {
    "title": "Froggy's Birthday Wish",
    "lexile": null,
    "words": [
     "get dressed",
     "blow out",
     "gobble down",
     "rip open",
     "dive in",
     "filled with"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you wish for on your birthday?"
     },
     {
      "tag": "적용",
      "q": "What present do you want for your birthday?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy feel sad on the way home?"
     },
     {
      "tag": "생각",
      "q": "How Did They Feel?"
     }
    ]
   },
   {
    "title": "Froggy's Worst Playdate",
    "lexile": null,
    "words": [
     "Saturday",
     "get dressed",
     "cookie jar",
     "playdate",
     "saxophone",
     "aftershave"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you like to do on Saturdays?"
     },
     {
      "tag": "적용",
      "q": "What do you wear when you want to look nice?"
     },
     {
      "tag": "생각",
      "q": "How did Froggy go home?"
     },
     {
      "tag": "생각",
      "q": "Why didn’t Froggy want to go back to sleep?"
     }
    ]
   },
   {
    "title": "Froggy Builds a Tree House",
    "lexile": "500L",
    "words": [
     "order out",
     "by yourself",
     "breakfast",
     "Band-Aid",
     "starving",
     "extra large"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What can you do in a tree house?"
     },
     {
      "tag": "상상",
      "q": "What would you like to build?"
     },
     {
      "tag": "생각",
      "q": "How did the boys climb up the tree?"
     },
     {
      "tag": "생각",
      "q": "How many pizzas did Froggy want at the end?"
     }
    ]
   },
   {
    "title": "Froggy's Halloween",
    "lexile": null,
    "words": [
     "Halloween",
     "dress up",
     "football player",
     "spiderweb",
     "practice",
     "tons of"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "What do you want to be for Halloween?"
     },
     {
      "tag": "적용",
      "q": "How do you get ready for a party?"
     },
     {
      "tag": "생각",
      "q": "Why did Mom laugh?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy want to be Ghost Frog?"
     }
    ]
   },
   {
    "title": "Froggy for President",
    "lexile": null,
    "words": [
     "get dressed",
     "bus stop",
     "circle time",
     "search party",
     "hog wild",
     "ballot box"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you do on election day?"
     },
     {
      "tag": "상상",
      "q": "What would you do if you were class president?"
     },
     {
      "tag": "생각",
      "q": "Why did Frogilina go on a search party?"
     },
     {
      "tag": "생각",
      "q": "How many votes did Froggy get?"
     }
    ]
   },
   {
    "title": "Froggy's Lemonade Stand",
    "lexile": null,
    "words": [
     "gold coin",
     "get dressed",
     "lemonade",
     "ice cube",
     "customer",
     "together"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "What would you buy with money?"
     },
     {
      "tag": "적용",
      "q": "What do you drink when you are thirsty?"
     },
     {
      "tag": "생각",
      "q": "How much sugar did Froggy pour in?"
     },
     {
      "tag": "생각",
      "q": "Why did the lemonade go away?"
     }
    ]
   },
   {
    "title": "Froggy Goes to Grandma's",
    "lexile": null,
    "words": [
     "breakfast",
     "leapfrog",
     "knock down",
     "painting",
     "water slide",
     "tear open"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Where would you like to go on a trip?"
     },
     {
      "tag": "상상",
      "q": "Which place would you like to visit with your grandma?"
     },
     {
      "tag": "생각",
      "q": "How did they travel first?"
     },
     {
      "tag": "생각",
      "q": "Why was Froggy so happy?"
     }
    ]
   },
   {
    "title": "Froggy Plays T-ball",
    "lexile": null,
    "words": [
     "wake up",
     "get dressed",
     "remember",
     "right field",
     "pick up",
     "home plate"
    ],
    "qs": [
     {
      "tag": "적용",
      "q": "How should you run the bases?"
     },
     {
      "tag": "적용",
      "q": "What sport do you like to play?"
     },
     {
      "tag": "생각",
      "q": "Why did Froggy wake himself up?"
     },
     {
      "tag": "생각",
      "q": "Why did Mom take Polly home?"
     }
    ]
   }
  ]
 },
 {
  "id": "winnie",
  "name": "마녀 위니 (Winnie the Witch)",
  "step": 2,
  "range": "약 560L",
  "writing": "Retell It! 이야기 다시 쓰기 · 하브루타 질문에 완전한 문장으로 답하기",
  "fromWorkbook": true,
  "books": [
   {
    "title": "Winnie the Witch",
    "lexile": "560L",
    "words": [
     "magic wand",
     "no longer",
     "rose bush",
     "wide open",
     "instead of",
     "no matter where"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you are Wilbur. How do you feel when Winnie sits on you?"
     },
     {
      "tag": "적용",
      "q": "What color is your room? Do you like it?"
     },
     {
      "tag": "종합",
      "q": "What should Winnie do to see Wilbur? Give your idea."
     },
     {
      "tag": "상상",
      "q": "If you had a magic wand, what would you change?"
     }
    ]
   },
   {
    "title": "Winnie in Winter",
    "lexile": null,
    "words": [
     "cat flap",
     "suddenly",
     "carefully",
     "exciting",
     "deckchair",
     "sleepily"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you can change the season with magic. Which season do you choose?"
     },
     {
      "tag": "적용",
      "q": "What do you do on a cold winter day?"
     },
     {
      "tag": "종합",
      "q": "Winnie wanted to stop winter with magic. Is it a good idea? Why?"
     },
     {
      "tag": "상상",
      "q": "Imagine you are one of the little animals. What do you say to Winnie?"
     }
    ]
   },
   {
    "title": "Winnie's Amazing Pumpkin",
    "lexile": null,
    "words": [
     "broomstick",
     "zoom off",
     "farmers' market",
     "help yourself",
     "special occasion",
     "as many ~ as"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you can grow anything in your garden. What do you grow?"
     },
     {
      "tag": "적용",
      "q": "What is your favorite vegetable? How do you like to eat it?"
     },
     {
      "tag": "종합",
      "q": "Winnie went inside just a minute too soon. What do you think will happen next?"
     },
     {
      "tag": "상상",
      "q": "Imagine you are Wilbur. You meet a giant caterpillar. What do you do?"
     }
    ]
   },
   {
    "title": "Winnie's Pirate Adventure",
    "lexile": null,
    "words": [
     "fancy dress party",
     "embarrassed",
     "treasure map",
     "walk the plank",
     "crow's nest",
     "treasure chest"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you go to a fancy dress party. What costume do you wear?"
     },
     {
      "tag": "적용",
      "q": "Have you ever felt embarrassed like Wilbur? When?"
     },
     {
      "tag": "종합",
      "q": "Winnie liked the costumes, but Wilbur didn’t. Why did they feel differently?"
     },
     {
      "tag": "상상",
      "q": "Imagine you are the crow. What do you say to Wilbur?"
     }
    ]
   },
   {
    "title": "Winnie's New Computer",
    "lexile": null,
    "words": [
     "interesting",
     "thank goodness",
     "do the trick",
     "try out",
     "turn A into B",
     "never mind"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you are Wilbur outside in the rain. How do you feel? What do you want to say?"
     },
     {
      "tag": "적용",
      "q": "What do you like to do on a computer or a tablet?"
     },
     {
      "tag": "종합",
      "q": "Winnie didn’t hear Wilbur because she was busy with the computer. What is a good way to use a computer?"
     },
     {
      "tag": "상상",
      "q": "Imagine you have a magic computer. What do you change with one click?"
     }
    ]
   },
   {
    "title": "Happy Birthday, Winnie",
    "lexile": null,
    "words": [
     "get ~ ready",
     "magic carpet",
     "prickle bush",
     "treasure hunt",
     "hide-and-seek",
     "blow out"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you have a birthday party. What kind of party do you want?"
     },
     {
      "tag": "적용",
      "q": "What do you do to get ready for a party?"
     },
     {
      "tag": "종합",
      "q": "Winnie said, “A good party always has a surprise.” Do you agree? Why?"
     },
     {
      "tag": "상상",
      "q": "Imagine you are a guest. What present do you give Winnie?"
     }
    ]
   },
   {
    "title": "Winnie Under the Sea",
    "lexile": null,
    "words": [
     "delicious",
     "comfortable",
     "no longer",
     "as well",
     "thousands of",
     "submarine"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you can go anywhere on holiday. Where do you want to go?"
     },
     {
      "tag": "적용",
      "q": "What do you pack for a trip?"
     },
     {
      "tag": "종합",
      "q": "Winnie thought the fish were lovely, but Wilbur thought they were delicious."
     },
     {
      "tag": "상상",
      "q": "Imagine you can turn into a sea animal. What do you want to be?"
     }
    ]
   },
   {
    "title": "Winnie in Space",
    "lexile": null,
    "words": [
     "just in case",
     "flying saucer",
     "falling star",
     "fire engine",
     "scrumptious",
     "scrap metal"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you go into space. What do you want to see?"
     },
     {
      "tag": "적용",
      "q": "What is a big adventure for you?"
     },
     {
      "tag": "종합",
      "q": "Winnie wanted a big adventure, but Wilbur didn’t. Who are you more like?"
     },
     {
      "tag": "상상",
      "q": "Imagine you meet a space rabbit. What do you say to it?"
     }
    ]
   },
   {
    "title": "Winnie Flies Again",
    "lexile": null,
    "words": [
     "zoom up",
     "used to",
     "helicopter",
     "hang glider",
     "ice-cream seller",
     "a pair of"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine you can fly on a broomstick. Where do you want to go?"
     },
     {
      "tag": "적용",
      "q": "How do you go to school? Is it safe?"
     },
     {
      "tag": "종합",
      "q": "Winnie didn’t see the helicopter, the hang glider or the building. Why do you think she didn’t see them?"
     },
     {
      "tag": "상상",
      "q": "Imagine you are the frog in the pond. What do you say to Winnie?"
     }
    ]
   }
  ]
 },
 {
  "id": "mercy-watson",
  "name": "Mercy Watson",
  "step": 3,
  "range": "450~550L",
  "writing": "주어진 두 단어로 나의 문장 만들기 · 하브루타 질문에 답 쓰기",
  "fromWorkbook": true,
  "books": [
   {
    "title": "Mercy Watson to the Rescue",
    "lexile": "450L",
    "words": [
     "a great deal of",
     "good company",
     "for dear life",
     "porcine wonder",
     "head of the table",
     "seat of honor"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If Mercy could talk, what would she say to Mr. and Mrs. Watson at night?"
     },
     {
      "tag": "적용",
      "q": "When do you feel afraid? What do you do then?"
     },
     {
      "tag": "종합",
      "q": "Is it a good idea for a pig to sleep in the same bed with people? Why or why not?"
     },
     {
      "tag": "상상",
      "q": "If you were Mr. Watson, what would you do?"
     }
    ]
   },
   {
    "title": "Mercy Watson Goes for a Ride",
    "lexile": "550L",
    "words": [
     "porcine wonder",
     "narrow one's eyes",
     "police cruiser",
     "flashing lights",
     "without a doubt",
     "in the middle of"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If Mercy could drive, where would she go?"
     },
     {
      "tag": "적용",
      "q": "Have you ever been a good sport? What did you give up?"
     },
     {
      "tag": "종합",
      "q": "Was it a good idea for Mrs. Watson to give Mercy toast to make her move? Why or why not?"
     },
     {
      "tag": "상상",
      "q": "If you were Baby, what folly would you like to try?"
     }
    ]
   },
   {
    "title": "Mercy Watson Fights Crime",
    "lexile": "510L",
    "words": [
     "in the meantime",
     "hit the trail",
     "corner of one's eye",
     "bucking bronco",
     "this is the life",
     "under arrest"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you heard “Yippie-i-oh” in your kitchen at night, what would you do?"
     },
     {
      "tag": "적용",
      "q": "What is your big dream?"
     },
     {
      "tag": "종합",
      "q": "Leroy wants to be a cowboy, but he is a thief. Can a thief become a good person?"
     },
     {
      "tag": "상상",
      "q": "What will Leroy say when he sees Mercy?"
     }
    ]
   },
   {
    "title": "Mercy Watson: Princess in Disguise",
    "lexile": "510L",
    "words": [
     "beyond compare",
     "from side to side",
     "goodness gracious",
     "trick or treat",
     "in hot pursuit",
     "brother and sister"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you could choose Mercy’s costume, what would it be?"
     },
     {
      "tag": "적용",
      "q": "What do you like to dress up as? Why?"
     },
     {
      "tag": "종합",
      "q": "Mrs. Watson chose a princess, but Mercy did not choose. Should Mercy choose her own costume? Why?"
     },
     {
      "tag": "상상",
      "q": "If the dress could talk, what would it say to Mercy?"
     }
    ]
   },
   {
    "title": "Mercy Watson Thinks Like a Pig",
    "lexile": "520L",
    "words": [
     "an awful lot of",
     "spring in one's step",
     "I beg your pardon",
     "crazy as a loon",
     "on the count of",
     "more than enough"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "If you lived next door to a pig, what would you do?"
     },
     {
      "tag": "적용",
      "q": "What would you do to beautify your room or yard?"
     },
     {
      "tag": "종합",
      "q": "Eugenia says she will lead a gracious life. What is a gracious life to you?"
     },
     {
      "tag": "상상",
      "q": "If the pansies could talk, what would they say to Mercy?"
     }
    ]
   },
   {
    "title": "Mercy Watson: Something Wonky This Way Comes",
    "lexile": null,
    "words": [
     "figure of speech",
     "concession stand",
     "hot on the trail",
     "officer of the law",
     "in the meantime",
     "come to the rescue"
    ],
    "qs": [
     {
      "tag": "상상",
      "q": "Imagine a movie called When Pigs Fly. What happens in it?"
     },
     {
      "tag": "적용",
      "q": "What is something that seems impossible to you?"
     },
     {
      "tag": "종합",
      "q": "Eugenia said “Absolutely not,” but she got into the car anyway. Why do you think she went?"
     },
     {
      "tag": "상상",
      "q": "If you worked at the concession stand, what would you shout?"
     }
    ]
   }
  ]
 }
];

// 리딩 성장 경로 순서 (쉬운 시리즈 → 어려운 시리즈)
export const PATH = ['biscuit', 'elephant-piggie', 'fly-guy', 'froggy', 'winnie', 'mercy-watson'];
SERIES.forEach((s) => { if (s.id === 'winnie') s.short = 'Winnie'; });

export function findBook(seriesId, title) {
  const s = SERIES.find((x) => x.id === seriesId);
  if (!s) return { series: null, book: null };
  return { series: s, book: s.books.find((b) => b.title === title) || null };
}
/** 리포트에 보일 렉사일: 이 책 값, 없으면 시리즈 범위 */
export function lexileOf(seriesId, title) {
  const { series, book } = findBook(seriesId, title);
  if (book && book.lexile) return { text: book.lexile, exact: true };
  return series ? { text: `${series.range} (시리즈)`, exact: false } : { text: '', exact: false };
}
export function nextBookOf(seriesId, title) {
  const { series } = findBook(seriesId, title);
  if (!series) return '';
  const i = series.books.findIndex((b) => b.title === title);
  return i >= 0 && i < series.books.length - 1 ? series.books[i + 1].title : '';
}
