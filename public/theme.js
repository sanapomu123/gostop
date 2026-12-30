// 꾸미기 설정: 문구·색깔·레이아웃의 기본값과 적용. 편집 화면은 editor.js.
// 저장 형식: { text: {키: 문구}, color: {키: #rrggbb 또는 투명도까지 #rrggbbaa}, layout: {키: 값} } — 기본값과 다른 것만 담는다.

export const COLORS = {
  wool: ['바탕', '#4d5439'], onwool: ['바탕 위 글씨', '#f8f1de'], stitch: ['자리 점선', '#a9a67c'],
  seat: ['자리 바탕', '#0000001a'], turn: ['차례인 자리 바탕', '#00000040'],
  menubar: ['위쪽 메뉴 버튼·냥 배지', '#1f1c1a59'], onmenubar: ['위쪽 메뉴 버튼·냥 배지 글씨', '#ffffff'],
  yellow: ['강조 (내 차례, 점수)', '#f2b82e'],
  red: ['주요 버튼', '#ab4a3c'], onred: ['주요 버튼 글씨', '#ffffff'],
  sub: ['방 만들기·관전·미니게임 버튼', '#5a6b3c'], onsub: ['방 만들기·관전·미니게임 버튼 글씨', '#ffffff'],
  dark: ['알림 바탕', '#1f1c1a'], ondark: ['알림 글씨', '#ffffff'],
  plain: ['보조 버튼', '#e6dabb'], onplain: ['보조 버튼 글씨', '#2f3a1c'],
  sheet: ['첫 화면·대기실 상자', '#f8f1de'], paper: ['창 바탕', '#f8f1de'], ink: ['창 글씨', '#2f3a1c'], line: ['입력칸·구분선', '#cbbf9b'],
  field: ['입력칸 바탕', '#ffffff'], back: ['카드 뒷면', '#de4846'],
};

export const PRESETS = {
  '담요 초록': {},
  '자주 방석': { wool: '#5e2233', stitch: '#c08a93', yellow: '#ffd166', red: '#d9412f', back: '#2f4b7c', sub: '#7a3a4c' },
  '남색 밤': { wool: '#22304f', stitch: '#8593b5', yellow: '#ffc857', red: '#d1495b', sub: '#3a5080' },
  '밝은 한지': { wool: '#e9dfc6', onwool: '#2a2521', stitch: '#a8946a', yellow: '#b3401f', sheet: '#fffaf0', paper: '#fffaf0', plain: '#eadfc4' },
};

export const FONTS = {
  'Do Hyeon': '도현', 'Black Han Sans': '검은고딕', Jua: '주아', Gaegu: '개구',
  'Nanum Myeongjo': '나눔명조', 'IBM Plex Sans KR': '플렉스 산스', 'Noto Sans KR': '노토 산스',
};

export const ZONES = { menu: '메뉴 줄', opps: '상대 자리', middle: '바닥', mine: '내 자리', hand: '내 손패' };

// [이름, 기본값, 종류, 조건] — range: [최소, 최대, 단위] · select: {값: 이름} · check
export const LAYOUT = {
  order: ['게임판 순서 (위에서 아래로)', Object.keys(ZONES), 'order'],
  hand: ['손패 크기', 100, 'range', [60, 160, '%']],
  floor: ['바닥 카드 크기', 100, 'range', [50, 100, '%']],
  caps: ['먹은 패 크기', 100, 'range', [60, 180, '%']],
  gap: ['손패 간격', 6, 'range', [0, 20, 'px']],
  cardr: ['카드 모서리 둥글기', 8, 'range', [0, 20, '%']],
  deck: ['더미 위치', 'center', 'select', { center: '가운데', left: '왼쪽', right: '오른쪽' }],
  opps: ['상대 두 명 배치', 'row', 'select', { row: '나란히', col: '위아래로' }],
  maxw: ['게임판 최대 너비', 1100, 'range', [500, 1800, 'px']],
  homew: ['첫 화면·대기실 너비', 460, 'range', [320, 800, 'px']],
  homey: ['첫 화면·대기실 위치', 'center', 'select', { start: '위', center: '가운데', end: '아래' }],
  radius: ['버튼·창 둥글기', 8, 'range', [0, 28, 'px']],
  fs: ['글자 크기', 16, 'range', [13, 22, 'px']],
  title: ['제목 글꼴', 'Jua', 'select', FONTS],
  body: ['본문 글꼴', 'Jua', 'select', FONTS],
  pattern: ['바탕 무늬', 'none', 'select', { wool: '담요 결', check: '체크', dots: '물방울', none: '없음' }],
  image: ['바탕 사진', '', 'image'],
  imagea: ['바탕 사진 진하기', 100, 'range', [0, 100, '%']],
  carda: ['카드 진하기', 100, 'range', [20, 100, '%']],
  avatar: ['게임판 아바타 크기', 32, 'range', [16, 72, 'px']],
  fan: ['첫 화면 카드 그림', true, 'check'],
  solo: ['첫 화면 혼자 연습하기', true, 'check'],
  border: ['자리 테두리', true, 'check'],
  sure: ['굳은자 표시', true, 'check'],
  alarm: ['청단·홍단·초단·고도리 비상·달성, 광, 고 알림', true, 'check'],
  hint: ['낼 수 있는 패 강조', true, 'check'],
  showavatar: ['게임판 아바타', true, 'check'],
  showpi: ['피 장수', false, 'check'],
  showcount: ['상대 손패 장수', false, 'check'],
  shownet: ['보유 냥', false, 'check'],
};

export const GROUPS = {
  home: '첫 화면', lobby: '대기실', game: '게임판', ask: '선택 창', result: '결과 창',
  chat: '채팅', profile: '프로필', draw: '그림판', avatar: '아바타 이름', mini: '미니게임', cabo: '카보', shop: '상점', gift: '기프티콘', give: '냥 주기(관리자)', rank: '랭킹', friend: '친구', quit: '나가기 창', view: '화면 투명도', pass: '입장 비밀번호', admin: '관리자 로그인', term: '화투 용어', msg: '안내 메시지', rules: '규칙',
};

// 화면에 따라 바뀌는 문구. 고정 문구는 index.html 의 data-t 에서 읽어 더한다.
export const TEXT = {
  'home.lead.solo': 'AI와 치는 연습판이에요.',
  'home.lead.invite': '{code} 방에 초대받았어요.',
  'lobby.me': '{name} (나)', 'lobby.host': '방장', 'lobby.kick': '내보내기',
  'lobby.wait': '기다리는 중...', 'lobby.empty': '기다리는 중...',
  'lobby.start2': '맞고 시작', 'lobby.start3': '고스톱 시작', 'lobby.more': '한 명 더 필요해요', 'lobby.waithost': '방장이 시작하길 기다려요',
  'game.off': '연결이 끊겼습니다', 'game.points': '{n}점', 'game.pi': '피 {n}', 'game.count': '손패 {n}', 'game.deck': '{n}장', 'game.money': '{n}냥',
  'game.go': '{n}고', 'game.gopop': '🌈 {n}고! 🌈', 'game.ppeok': '{n}뻑', 'game.pass': '뒤집기만',
  'game.myturn': '내 차례예요', 'game.turn': '{name} 차례', 'game.gostop': '고 할까요, 스톱 할까요?', 'game.choose': '가져올 패를 고르세요',
  'game.think': '{name}: 고민 중', 'game.over': '판이 끝났어요', 'game.mult': '이번 판 ×{n}',
  'game.soundon': '소리 켬', 'game.soundoff': '소리 끔', 'game.guest': '나', 'game.bot1': '[봇] 짼', 'game.bot2': '[봇] 징징', 'game.bot3': '[봇] 세린', 'game.bot4': '[봇] 카푹',
  'ask.bomb': '폭탄을 던질까요?', 'ask.bomb.yes': '폭탄',
  'ask.shake': '흔들고 낼까요?', 'ask.shake.yes': '흔들기',
  'ask.seon': '선 정하기', 'ask.seon.help': '패를 한 장 고르세요. 가장 높은 월을 고른 사람이 선이에요.', 'ask.seon.wait': '모두 고를 때까지 기다려요.', 'ask.seon.back': '돌아가기', 'ask.seon.won': '{name} 선!', 'ask.seon.month': '{n}월', 'ask.seon.card': '{n}번째 패',
  'ask.one': '한 장만 내기',
  'ask.which': '어느 패를 가져올까요?', 'ask.flipped': '뒤집은 패: {card}', 'ask.played': '낸 패: {card}',
  'ask.score': '{n}점 났어요', 'ask.go': '{n}고!', 'ask.stop': '스톱', 'game.deciding': '고/스톱 고르는 중', 'game.stopped': '스톱!',
  'result.win': '이겼어요!', 'result.lose': '{name} 승리', 'result.draw': '나가리', 'result.draw.help': '아무도 나지 못했어요. 다음 판은 점수가 두 배예요.',
  'result.practice': '연습 냥이라 내 보유 냥은 그대로예요.', 'result.short': '가진 만큼만 냈어요.', 'result.draw.go': '냥 벌러 가기',
  'ask.gukjin': '국진을 무엇으로 쓸까요?', 'ask.gukjin.yeol': '열끗', 'ask.gukjin.pi': '쌍피', 'ask.gukjin.short': '점수 부족',
  'game.have': '보유 {n}', 'game.sure': '굳은자', 'game.shake': '흔들기', 'game.bomb': '폭탄', 'game.shook': '흔들었어요!', 'game.alarm': '{kind} 비상!', 'game.made.고도리': '🕊️ 고도리 🕊️', 'game.made.청단': '🟦 청단 🟦', 'game.made.홍단': '🟥 홍단 🟥', 'game.made.초단': '⬜️ 초단 ⬜️', 'game.made.삼광': '🎴 삼광 🎴', 'game.made.사광': '🎴 사광 🎴', 'game.made.오광': '🎴 오광 🎴', 'game.gukjin': '국진을 고르세요', 'game.watching': '관전 중이에요. 손패는 보이지 않아요.', 'game.watchers': '관전 {n}명', 'lobby.watching': '관전 중', 'lobby.watchers': '관전: {names}',
  'lobby.unit': '점당', 'channel.in': '{name} 채널', 'channel.invite': '방 입장', 'channel.gostop': '고스톱', 'channel.seotda': '섯다', 'home.seotda2': '두 장 섯다', 'home.seotda3': '세 장 섯다', 'lobby.unit.sd': '기본 판돈', 'lobby.seotda': '섯다', 'lobby.cabo': '미니게임 · 카보',
  'sd.enter': '입장 중', 'sd.enter.n': '{a} / {n}명', 'sd.ranks': '족보', 'sd.all': '전체 족보에서 내 패 보기', 'sd.all.close': '전체 족보 접기', 'result.bots': '봇에게 딴 {n}은 쌓이지 않아요.', 'result.bots.lost': '봇에게 잃은 {n}은 나가지 않아요.', 'sd.die': '다이', 'sd.show': '승부!', 'sd.win': '이겨요', 'sd.lose': '져요', 'sd.redo': '다시 쳐요', 'sd.check': '체크', 'sd.call': '콜', 'sd.bbing': '삥', 'sd.double': '따당', 'sd.half': '하프', 'sd.allin': '올인', 'sd.man': '{n}만냥', 'sd.use': '이 두 장으로',
  'sd.help.pick': '쓸 패 두 장을 고르세요', 'sd.help.call': '콜하려면 {n}', 'sd.picking': '패를 고르는 중', 'sd.tie': '비겼어요!', 'sd.re': '구사!', 'sd.bigre': '멍텅구리 구사!', 'sd.again': '판돈 그대로 다시 쳐요',
  'cabo.points': '{n}점', 'cabo.called': '카보!', 'cabo.deck': '더미 {n}', 'cabo.peek': '내 카드 보기', 'cabo.spy': '훔쳐보기', 'cabo.trade': '맞바꾸기',
  'cabo.card': '{name} {n}번째 카드', 'cabo.cardv': '{name} {n}번째 카드, {v}', 'cabo.start': '카드를 외우는 중', 'cabo.lobby.start': '{n}명으로 시작', 'cabo.lobby.empty': '빈자리',
  'cabo.ready': '외웠어요', 'cabo.ok': '확인했어요', 'cabo.draw': '더미에서 뽑기', 'cabo.take': '버린 {v} 가져오기', 'cabo.call': '카보!', 'cabo.swap': '고른 카드와 바꾸기 ({n})', 'cabo.back': '도로 놓기',
  'cabo.discard': '버리기', 'cabo.discard.power': '버리고 {power}', 'cabo.skip': '건너뛰기', 'cabo.trade.go': '맞바꾸기',
  'cabo.help.peek': '내 카드 두 장을 골라 확인하세요.', 'cabo.help.learn': '숫자를 외우세요. 다시 보여주지 않아요!', 'cabo.help.wait': '모두 외울 때까지 기다려요.',
  'cabo.help.turn': '카드를 뽑거나, 버린 카드를 가져오거나, 내 합이 가장 낮다 싶으면 카보!', 'cabo.help.last': '누군가 카보를 외쳤어요. 이번이 마지막 차례예요!', 'cabo.help.drawn': '바꿀 내 카드를 고르거나 버리세요. 같은 숫자끼리는 여러 장도 돼요.', 'cabo.help.taken': '바꿀 내 카드를 고르세요. 가져온 카드는 앞면으로 놓여요.',
  'cabo.help.look': '숫자를 외우고 확인을 누르세요.', 'cabo.help.peek.own': '확인할 내 카드를 누르세요.', 'cabo.help.spy': '몰래 볼 상대 카드를 누르세요.', 'cabo.help.trade': '내 카드 한 장과 상대 카드 한 장을 고르세요.',
  'cabo.say.cabo': '{name} 카보!', 'cabo.say.fail': '{name} 교환 실패', 'cabo.say.trade': '{name}, {other}의 카드와 맞바꿈', 'cabo.say.spy': '{name}, {other}의 카드를 훔쳐봄', 'cabo.say.peek': '{name}, 자기 카드를 봄',
  'cabo.say.take': '{name}, 버린 카드를 가져감', 'cabo.say.draw': '{name}, 카드를 뽑음', 'cabo.say.discard': '{name}, 버림', 'cabo.say.swap': '{name}, {n}장 바꿈', 'cabo.say.begin': '시작!', 'cabo.say.reveal': '카드 공개!',
  'cabo.win': '이번 판은 {name} 승리', 'cabo.champ': '최종 우승 {name}!', 'cabo.moon': '{name} 12·12·13·13 완성! 나머지는 모두 50점이에요.', 'cabo.missed': '{name} 카보 실패로 10점이 더해졌어요.',
  'cabo.col.name': '이름', 'cabo.col.cards': '카드', 'cabo.col.score': '이번 판', 'cabo.col.total': '합계', 'cabo.next': '다음 판', 'cabo.newgame': '0점부터 다시',
  'shop.rich': '보유 냥이 {n}보다 적을 때 할 수 있어요.', 'shop.brief': '{s}초 안에 같은 달끼리 맞춰 최대 {n}', 'day.help': '{h}시간에 한 번 {n}', 'day.go': '{n} 받기', 'day.wait': '{t} 뒤에 다시', 'day.paid': '출석했어요. {n}과 경험치 {e}을 받았어요!', 'day.early': '아직 {h}시간이 지나지 않았어요.', 'game.man': '{n}만 냥',
  'shop.start': '시작하기', 'shop.retry': '한 판 더', 'shop.left': '남은 기회 {n}번', 'shop.pairs': '{n}/{all}', 'shop.card': '{n}번째 패', 'shop.open': '{n}번째 패, {card}',
  'shop.clear': '모두 맞혔어요!', 'shop.done': '기회를 다 썼어요', 'shop.timeup': '시간이 다 됐어요', 'shop.got': '{n}쌍 성공',
  'gift.get': '획득하기', 'gift.sure': '한 번 더 누르면 획득', 'gift.short': '냥 부족', 'gift.sold': '매진', 'gift.soldout': '판매 완료', 'gift.late': '기간 만료', 'gift.got': '🎁 획득했어요!', 'gift.look': '보기',
  'gift.info': '{name} 사용처와 유효 기간 보기', 'gift.baddate': '유효 기간을 20270131처럼 적어 주세요.', 'gift.noplace': '아직 적혀 있지 않아요', 'gift.nountil': '적혀 있지 않아요', 'gift.valid': '{d}까지', 'gift.when': '{d} 획득', 'gift.none': '아직 진열된 기프티콘이 없어요.', 'gift.mine.none': '아직 획득한 기프티콘이 없어요.',
  'gift.edit': '수정', 'gift.edit.title': '기프티콘 수정', 'gift.edit.save': '수정 저장', 'gift.edit.kept': '등록된 사진 그대로', 'gift.edited': '수정했어요.', 'msg.changed': '방금 가격이 바뀌었어요. 다시 확인해 주세요.',
  'gift.added': '진열했어요.', 'gift.needphoto': '진짜 기프티콘 사진을 골라 주세요.', 'gift.badphoto': '이 사진은 읽을 수 없어요. 화면을 캡처한 사진으로 해 보세요.', 'gift.drop': '치우기', 'gift.drop.sure': '정말 치우기', 'gift.buyer': '{name}님이 획득', 'gift.onsale': '판매 중',
  'msg.nogift': '없어진 기프티콘이에요.', 'msg.sold': '방금 다른 사람이 획득했어요.', 'msg.expired': '유효 기간이 지난 기프티콘이에요.', 'msg.inplay': '게임 중에는 획득할 수 없어요. 판이 끝난 뒤에 해 주세요.', 'msg.nomoney': '냥이 부족해요.', 'msg.giftfail': '처리하지 못했어요. 잠시 뒤 다시 해 주세요.',
  'rank.mine': '내 순위 {n}위 / {all}명 · Lv.{lv}', 'level.n': 'Lv.{n}', 'level.grade': 'Lv.{n} {g}', 'level.exp': '경험치 {a} / {b}', 'level.gain': '경험치 +{n}', 'level.up': '레벨 업!',
  'level.sprout': '새싹', 'level.bud': '봉오리', 'level.flower': '꽃', 'level.gold': '금꽃', 'rank.noname': '이름을 정하면 랭킹에 올라가요.',
  'login.need': '이름과 비밀번호를 적어 주세요.', 'login.new': '‘{name}’은(는) 처음 쓰는 이름이에요. 새로 만들까요?', 'login.taken': '다른 사람이 쓰는 이름이에요.',
  'login.newpw': '비밀번호 바꾸기', 'login.change': '바꾸기', 'login.changed': '비밀번호를 바꿨어요.', 'login.out': '로그아웃', 'login.out.sure': '한 번 더 누르면 로그아웃해요',
  'msg.short': '비밀번호는 4자 이상으로 적어 주세요.', 'msg.wrongpw': '이미 있는 이름이에요. 본인이면 비밀번호를 확인하고, 아니면 다른 이름을 써 주세요.', 'msg.manytries': '비밀번호를 여러 번 틀렸어요. 10분 뒤 다시 해 주세요.',
  'user.no': 'ID: {n}', 'friend.noname': '이름 없음', 'friend.wants': '친구가 되고 싶어 해요', 'friend.yes': '수락', 'friend.no': '거절', 'friend.none': '아직 친구가 없어요. 친구 코드를 주고받아 보세요.',
  'friend.playing': '게임 중', 'friend.lobby': '대기실', 'friend.online': '접속 중', 'friend.offline': '오프라인', 'friend.watch': '관전', 'friend.join': '같이 치기', 'friend.cut': '끊기', 'friend.cut.sure': '정말 끊기',
  'friend.sent': '친구 요청을 보냈어요.', 'friend.now': '친구가 됐어요!',
  'msg.nofriend': '그런 친구 코드가 없어요.', 'msg.self': '내 코드예요. 친구의 코드를 적어 주세요.', 'msg.already': '이미 친구예요.', 'msg.manyfriends': '친구나 요청이 꽉 찼어요.', 'msg.rich': '아직 냥이 넉넉해요.', 'msg.bad': '처리하지 못했어요.',
  'msg.poor': '{name}님 냥이 부족해요. {n}이 있어야 시작할 수 있어요.', 'msg.manywatch': '관전자가 꽉 찼어요.', 'msg.gone': '방이 닫혔어요.', 'result.all': '전부 부담', 'result.again': '한 판 더!', 'result.lobby': '대기실로',
  'result.home': '처음으로', 'result.leave': '방 나가기', 'result.wait': '방장이 다음 판을 시작하길 기다려요.',
  'chat.emoji': '😁🤔🤭🤣😑😪😱😭🤬🤪',
  'chat.q1': '안녕하세요!', 'chat.q2': '빨리 치세요~', 'chat.q3': '아싸!', 'chat.q4': '아이고…', 'chat.q5': '못 먹어도 고!', 'chat.q6': '한 판 더!',
  'profile.name': '이름', 'profile.bio': '한마디', 'profile.bio.hint': '예: 고는 못 참지', 'profile.avatar': '아바타',
  'profile.presets': '미리 그린 아바타', 'profile.mine': '내가 그린 아바타', 'profile.draw': '아바타 직접 그리기', 'profile.edit': '이 그림 고치기',
  'profile.delete': '이 그림 지우기', 'profile.delete.sure': '한 번 더 누르면 지워요', 'profile.stats': '전적', 
  'profile.have': '보유 냥', 'profile.games': '승패', 'profile.record': '{w}승 {l}패 {d}무', 'profile.rate': '승률', 'profile.best': '최고 점수', 'profile.run': '최다 연승', 'profile.net': '딴 냥 합계',
  'profile.reset': '전적 지우기', 'profile.reset.sure': '한 번 더 누르면 지워요', 'profile.close': '닫기', 'profile.modify': '수정하기', 'profile.done': '수정 끝내기', 'profile.bot': '컴퓨터 상대예요.', 'profile.open': '프로필 열기', 'profile.see': '{name} 프로필 보기',
  'draw.title': '아바타 그리기', 'draw.pen': '펜', 'draw.erase': '지우개', 'draw.fill': '채우기', 'draw.drop': '색 뽑기', 'draw.size': '굵기 {n}', 'draw.mirror': '좌우 대칭', 'draw.grid': '눈금',
  'draw.undo': '되돌리기', 'draw.redo': '다시 하기', 'draw.clear': '모두 지우기', 'draw.color': '색', 'draw.base': '밑그림 가져오기', 'draw.save': '저장', 'draw.cancel': '취소', 'draw.cancel.sure': '저장 안 하고 닫기',
  'draw.empty': '한 칸이라도 그려 주세요.', 'draw.max': '그림은 {n}장까지 보관해요. 안 쓰는 그림을 지워 주세요.',
  'avatar.1': '호랑이', 'avatar.2': '고양이', 'avatar.3': '멧돼지', 'avatar.4': '두꺼비', 'avatar.5': '할머니', 'avatar.6': '선비', 'avatar.7': '도깨비', 'avatar.8': '팔광', 'avatar.9': '매화', 'avatar.10': '학',
  'pass.wrong': '입장 비밀번호가 달라요.', 'msg.passmany': '너무 여러 번 틀렸어요. 1분 뒤 다시 해 주세요.',
  'give.find': '유저 찾기', 'give.see': '{name} (ID: {no}) · 지금 {now} → {after}', 'give.go': '{n} 주기', 'give.done': '{name}님에게 {n}을 줬어요.', 'give.nobody': '그런 유저가 없어요. 이름이나 고유번호를 확인해 주세요.', 'give.fail': '처리됐는지 확인하지 못했어요. 유저를 다시 찾아서 보유 냥을 먼저 확인해 주세요.',
  'admin.hello': '관리자로 로그인했어요. 오른쪽 위 ⋯ 안에 관리자 메뉴가 있어요.', 'admin.wrong': '비밀번호가 달라요.', 'admin.unsaved': '저장하지 않은 디자인이 있어요. 꾸미기에서 ‘저장’을 눌러야 모두에게 보여요.', 'admin.lost': '서버가 다시 켜지면서 디자인이 지워졌어요. 이 브라우저에 남은 것을 불러왔으니 꾸미기에서 ‘저장’을 눌러 주세요.', 'admin.many': '너무 여러 번 틀렸어요. 1분 뒤 다시 해 주세요.',
  'game.quit.booked': '예약됨', 'game.leaving': '이번 판이 끝나면 나가요', 'quit.booked': '이번 판이 끝나면 나가요. 취소하려면 다시 누르세요.', 'quit.unbooked': '나가기 예약을 취소했어요.', 'quit.bye': '예약한 대로 방에서 나왔어요.',
  'quit.solo': '이번 판은 저장되지 않아요.', 'quit.watch': '관전을 그만둬요.', 'quit.online': '지금 나가면 남은 판은 봇이 이어서 쳐요.', 'quit.fine': '지금 나가면 경험치 {n}이 깎이고, 남은 판은 봇이 이어서 쳐요.', 'quit.fined': '경험치 {n}이 깎였어요.',
  'msg.again': '다시 연결됐어요.', 'msg.noserver': '서버에 연결하지 못했어요.', 'msg.retry': '연결이 끊겨 다시 잇는 중이에요…',
  'msg.kicked': '방장이 자리를 비웠어요. 다른 방에 들어가 주세요.', 'msg.replaced': '다른 창에서 이 자리로 들어왔어요.',
  'msg.name': '이름을 먼저 적어 주세요.', 'msg.code': '방 코드 네 글자를 적어 주세요.', 'msg.copied': '초대 링크를 복사했어요.', 'msg.copyfail': '아래 링크를 길게 눌러 복사해 주세요.',

  'msg.full': '방이 꽉 찼어요. ‘관전’을 누르면 볼 수 있어요.', 'msg.playing': '지금 게임 중이에요. ‘관전’을 누르면 볼 수 있어요.', 'msg.busy': '방이 너무 많아요. 잠시 뒤 다시 해 주세요.', 'msg.noroom': '그런 방이 없어요. 코드를 확인해 주세요.',
  'term.month': '{m}월 {kind}', 'term.sheets': '{kind} {n}장',
};
for (const w of ['광', '열끗', '띠', '피', '쌍피', '보너스 쌍피', '국진', '고도리', '홍단', '청단', '초단', '오광', '사광', '삼광', '비삼광',
  '쪽', '뻑', '자뻑', '뻑 먹기', '세 번 뻑', '따닥', '싹쓸이', '폭탄', '흔들기', '흔들기·폭탄', '보너스', '국진 열끗', '국진 쌍피', '스톱', '총통', '나가리', '멍따', '피박', '광박', '고박', '독박']) TEXT[`term.${w}`] = w;

export const current = { text: {}, color: {}, layout: {} };

export const get = (part, key) => current[part][key] ?? (part === 'text' ? TEXT[key] : { color: COLORS, layout: LAYOUT }[part][key][1]);
export const t = (key, v = {}) => (get('text', key) ?? key).replace(/\{(\w+)\}/g, (m, n) => (v[n] !== undefined ? v[n] : m));
/** 엔진이 보내는 용어(쪽, 피 12장, 2고 …)를 꾸민 문구로 */
export function term(s) {
  let m;
  if ((m = /^(\d+)고$/.exec(s))) return t('game.go', { n: m[1] });
  if ((m = /^(열끗|띠|피) (\d+)장$/.exec(s))) return t('term.sheets', { kind: t(`term.${m[1]}`), n: m[2] });
  return `term.${s}` in TEXT ? t(`term.${s}`) : s;
}

/** 믿을 수 없는 입력에서 아는 값만 남긴다. 서버도 저장 전에 쓴다. */
export function cleanTheme(raw) {
  const out = { text: {}, color: {}, layout: {} };
  const own = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : []);
  for (const [k, v] of own(raw?.text)) if (/^[a-z]+\.[^<>"]{1,30}$/.test(k) && typeof v === 'string') out.text[k] = v.slice(0, 500);
  for (const [k, v] of own(raw?.color)) if (Object.hasOwn(COLORS, k) && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) out.color[k] = v;
  for (const [k, v] of own(raw?.layout)) {
    if (!Object.hasOwn(LAYOUT, k)) continue;
    const [, , type, opt] = LAYOUT[k];
    const ok = type === 'range' ? Number.isFinite(v) && v >= opt[0] && v <= opt[1]
      : type === 'select' ? typeof v === 'string' && Object.hasOwn(opt, v)
        : type === 'check' ? typeof v === 'boolean'
          : type === 'order' ? Array.isArray(v) && v.length === 5 && Object.keys(ZONES).every((z) => v.includes(z))
            : typeof v === 'string' && v.length < 900000 && /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$/.test(v);
    if (ok) out.layout[k] = v;
  }
  return out;
}

export function setTheme(raw) { Object.assign(current, cleanTheme(raw)); }

const each = (attr, fn) => document.querySelectorAll(`[${attr}]`).forEach((e) => fn(e, e.getAttribute(attr)));
/** index.html 에 적힌 문구를 기본값으로 읽어 둔다 (처음 한 번). */
export function collectText() {
  each('data-t', (e, k) => { TEXT[k] ??= e.textContent; });
  each('data-t-ph', (e, k) => { TEXT[k] ??= e.placeholder; });
}

export function applyTheme() {
  const css = document.documentElement.style;
  const L = (k) => get('layout', k);
  for (const k in COLORS) css.setProperty(`--${k}`, get('color', k));
  css.setProperty('--hand-k', L('hand') / 100);
  css.setProperty('--floor-k', L('floor') / 100);
  css.setProperty('--caps-k', L('caps') / 100);
  css.setProperty('--gap', `${L('gap')}px`);
  css.setProperty('--imagea', L('imagea') / 100);
  css.setProperty('--carda', L('carda') / 100);
  css.setProperty('--avatar', `${L('avatar')}px`);
  css.setProperty('--cardr', L('cardr') / 100);
  css.setProperty('--maxw', `${L('maxw')}px`);
  css.setProperty('--homew', `${L('homew')}px`);
  css.setProperty('--homey', L('homey') === 'center' ? 'center' : `flex-${L('homey')}`);
  css.setProperty('--radius', `${L('radius')}px`);
  css.setProperty('--fs', `${L('fs')}px`);
  css.setProperty('--title', `"${L('title')}"`);
  css.setProperty('--body', `"${L('body')}"`);
  css.setProperty('--image', L('image') ? `url("${L('image')}")` : 'none');
  L('order').forEach((z, i) => css.setProperty(`--o-${z}`, i));
  const d = document.body.dataset;
  for (const k of ['pattern', 'deck', 'opps', 'fan', 'solo', 'border', 'hint']) d[k] = L(k);

  const href = `https://fonts.googleapis.com/css2?${[...new Set([L('title'), L('body')])].map((f) => `family=${f.replaceAll(' ', '+')}${/IBM|Noto|Myeongjo|Gaegu/.test(f) ? ':wght@400;700' : ''}`).join('&')}&display=swap`;
  const font = document.getElementById('fonts');
  if (font.href !== href) font.href = href;

  each('data-t', (e, k) => { e.textContent = t(k); });
  each('data-t-ph', (e, k) => { e.placeholder = t(k); });
}
