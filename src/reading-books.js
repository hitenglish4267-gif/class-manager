// 리딩 리포트용 원서 목록 (원장님 워크북 시리즈 6개)
// lexile: 출판사·도서관 자료에서 확인된 값만 적었어요. 모르는 책은 null → 시리즈 범위로 보여 줘요.

export const STEPS = [
  { n: 1, name: '입문', desc: '낱말과 아주 짧은 문장' },
  { n: 2, name: '기초', desc: '쉬운 문장으로 된 이야기책' },
  { n: 3, name: '초급', desc: '장이 나뉜 짧은 챕터북' },
  { n: 4, name: '중급', desc: '줄거리가 긴 동화와 소설' },
  { n: 5, name: '고급', desc: '소설과 다양한 정보 글' },
];

const S = (id, name, step, range, books) => ({ id, name, step, range, books: books.map(([title, lexile]) => ({ title, lexile: lexile ?? null })) });

export const SERIES = [
  S('biscuit', 'Biscuit', 1, '150~310L', [
    ['Biscuit', '190L'], ['Biscuit Finds a Friend', '210L'], ['Bathtime for Biscuit', '150L'], ["Biscuit's New Trick", '160L'],
    ['Biscuit Wants to Play', '170L'], ['Biscuit Goes to School', '160L'], ["Biscuit's Big Friend", '250L'], ['Biscuit Wins a Prize', '190L'],
    ['Biscuit and the Baby', '170L'], ['Biscuit Visits the Big City', '230L'], ["Biscuit's Day at the Farm", '260L'], ['Biscuit and the Little Pup', '240L'],
    ['Biscuit Takes a Walk', '140L'], ['Biscuit Meets the Class Pet', '210L'], ['Biscuit and the Lost Teddy Bear', '210L'], ['Biscuit Plays Ball', '180L'],
    ['Biscuit in the Garden', '250L'], ['Biscuit Loves the Library', '230L'], ['Biscuit Goes Camping', '230L'], ['Biscuit Feeds the Pets', '230L'],
    ['Biscuit Flies a Kite', '190L'], ['Biscuit and the Big Parade!', '230L'], ["Biscuit's Snow Day Race", '220L'], ['Biscuit Visits the Firehouse', '310L'],
    ['Biscuit and the Great Fall Day', '250L'], ['Biscuit Loves the Park', '220L'], ['Biscuit and the Little Llamas', '290L'],
  ]),
  S('elephant-piggie', 'Elephant & Piggie', 1, 'BR~330L', [
    ['Today I Will Fly!'], ['My Friend Is Sad', 'BR'], ['I Am Invited to a Party!'], ['There Is a Bird on Your Head!'],
    ['I Love My New Toy!'], ['I Will Surprise My Friend!'], ['Are You Ready to Play Outside?', '140L'], ['Watch Me Throw the Ball!'],
    ['Elephants Cannot Dance!', '150L'], ['Pigs Make Me Sneeze!'], ['I Am Going!'], ['Can I Play Too?', '180L'],
    ['We Are in a Book!', '200L'], ['I Broke My Trunk!'], ['Should I Share My Ice Cream?'], ['Happy Pig Day!', '170L'],
    ['Listen to My Trumpet!'], ["Let's Go for a Drive!"], ['A Big Guy Took My Ball!'], ["I'm a Frog!"],
    ['My New Friend Is So Fun!'], ['Waiting Is Not Easy!'], ['I Will Take a Nap!'], ['I Really Like Slop!'], ['The Thank You Book', '330L'],
  ]),
  S('fly-guy', 'Fly Guy', 2, '270~530L', [
    ['Hi! Fly Guy', '380L'], ['Super Fly Guy', '360L'], ['Shoo, Fly Guy!', '410L'], ['There Was an Old Lady Who Swallowed Fly Guy'],
    ['Fly High, Fly Guy!', '270L'], ['Hooray for Fly Guy!', '270L'], ['I Spy Fly Guy!', '310L'], ['Fly Guy Meets Fly Girl!', '310L'],
    ['Buzz Boy and Fly Guy', '380L'], ['Fly Guy vs. the Fly Swatter!'], ['Ride, Fly Guy, Ride!'], ["There's a Fly Guy in My Soup"],
    ["Fly Guy's Amazing Tricks"], ["Fly Guy's Ninja Christmas", '460L'], ['Fly Guy and the Frankenfly'], ['Prince Fly Guy'],
    ["Fly Guy's Big Family"], ['Fly Guy and the Alienzz'], ['Fly Guy and Fly Girl: Night Fright'],
  ]),
  S('froggy', 'Froggy', 2, '300~600L', [
    ['Froggy Gets Dressed', '300L'], ["Let's Go, Froggy!"], ['Froggy Learns to Swim'], ['Froggy Goes to School', '490L'],
    ['Froggy Plays Soccer', '440L'], ["Froggy's First Kiss"], ["Froggy's Halloween"], ['Froggy Goes to Bed', '390L'],
    ['Froggy Bakes a Cake'], ['Froggy Eats Out', '510L'], ["Froggy's Best Christmas"], ['Froggy Plays in the Band'],
    ["Froggy's Sleepover"], ['Froggy Goes to Camp'], ['Froggy Plays T-ball'], ["Froggy's Best Babysitter", '600L'],
    ['Froggy Rides a Bike'], ['Froggy Builds a Tree House', '500L'], ['Froggy Gets a Doggy', '500L'], ["Froggy's Worst Playdate"],
    ["Froggy's Baby Sister"], ['Froggy Goes to Hawaii'], ["Froggy's Birthday Wish"], ['Froggy Goes to the Library', '470L'], ['Froggy Is the Best', '400L'],
  ]),
  S('winnie', '마녀 위니 (Winnie the Witch)', 2, '약 560L', [
    ['Winnie the Witch', '560L'], ['Winnie in Winter'], ["Winnie's Amazing Pumpkin"], ["Winnie's Pirate Adventure"], ["Winnie's New Computer"],
    ['Happy Birthday, Winnie'], ['Winnie Under the Sea'], ['Winnie in Space'], ['Winnie Flies Again'],
  ]),
  S('mercy-watson', 'Mercy Watson', 3, '450~550L', [
    ['Mercy Watson to the Rescue', '450L'], ['Mercy Watson Goes for a Ride', '550L'], ['Mercy Watson Fights Crime', '510L'],
    ['Mercy Watson: Princess in Disguise', '510L'], ['Mercy Watson Thinks Like a Pig', '520L'], ['Mercy Watson: Something Wonky This Way Comes'],
  ]),
];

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
