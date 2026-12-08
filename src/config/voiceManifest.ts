import type { AlphabetLetter } from './alphabetConfig';

export const ABC_CONNECTOR_URLS = {
  promptFind: '/audio/voice/abc/prompt_find.mp3',
  promptNext: '/audio/voice/abc/prompt_next.mp3',
  praiseGreat: '/audio/voice/abc/praise_great.mp3',
  praiseAllDone: '/audio/voice/abc/praise_all_done.mp3',
  goDrive: '/audio/voice/abc/go_drive.mp3',
  oopsThisIs: '/audio/voice/abc/oops_this_is.mp3'
} as const;

export function getAbcLetterAudioUrl(letter: AlphabetLetter): string {
  return `/audio/voice/abc/${letter.toLowerCase()}.mp3`;
}

export const GAME_VOICE_URLS = {
  parkSuccess: '/audio/voice/game/park_success.mp3',
  craneRescue: '/audio/voice/game/crane_rescue.mp3',
  cruiseOn: '/audio/voice/game/cruise_on.mp3',
  cruiseArrive: '/audio/voice/game/cruise_arrive.mp3',
  redLight: '/audio/voice/game/red_light.mp3',
  lowBattery: '/audio/voice/game/low_battery.mp3',
  lowFuel: '/audio/voice/game/low_fuel.mp3',
  tollEtc: '/audio/voice/game/toll_etc.mp3',
  tollFree: '/audio/voice/game/toll_free.mp3',
  tollManual: '/audio/voice/game/toll_manual.mp3',
  chargeDone: '/audio/voice/game/charge_done.mp3',
  fuel92: '/audio/voice/game/fuel_92.mp3',
  fuel95: '/audio/voice/game/fuel_95.mp3',
  eatBurger: '/audio/voice/game/eat_burger.mp3',
  eatJuice: '/audio/voice/game/eat_juice.mp3',
  eatIcecream: '/audio/voice/game/eat_icecream.mp3',
  introL1: '/audio/voice/game/intro_l1.mp3',
  introL2: '/audio/voice/game/intro_l2.mp3',
  introL3: '/audio/voice/game/intro_l3.mp3',
  introL4: '/audio/voice/game/intro_l4.mp3',
  introL5: '/audio/voice/game/intro_l5.mp3',
  introL6: '/audio/voice/game/intro_l6.mp3',
  introL7: '/audio/voice/game/intro_l7.mp3',
  introL8: '/audio/voice/game/intro_l8.mp3',
  trigL1V1: '/audio/voice/game/trig_l1_v1.mp3',
  trigL1V2: '/audio/voice/game/trig_l1_v2.mp3',
  trigL2V1: '/audio/voice/game/trig_l2_v1.mp3',
  trigL2V2: '/audio/voice/game/trig_l2_v2.mp3',
  trigL3V1: '/audio/voice/game/trig_l3_v1.mp3',
  trigL3V2: '/audio/voice/game/trig_l3_v2.mp3',
  trigL4V1: '/audio/voice/game/trig_l4_v1.mp3',
  trigL5V1: '/audio/voice/game/trig_l5_v1.mp3',
  trigL6V0: '/audio/voice/game/trig_l6_v0.mp3',
  trigL6V1: '/audio/voice/game/trig_l6_v1.mp3',
  trigL7V1: '/audio/voice/game/trig_l7_v1.mp3',
  trigL8V1: '/audio/voice/game/trig_l8_v1.mp3',
  introModeDiagonal: '/audio/voice/game/intro_mode_diagonal.mp3',
  introModeParallel: '/audio/voice/game/intro_mode_parallel.mp3',
  introModeReverse: '/audio/voice/game/intro_mode_reverse.mp3',
  driveStart: '/audio/voice/game/drive_start.mp3',
  driveStartReverse: '/audio/voice/game/drive_start_reverse.mp3',
  driveStartParallel: '/audio/voice/game/drive_start_parallel.mp3',
  driveStartDiagonal: '/audio/voice/game/drive_start_diagonal.mp3',
  approachReverse: '/audio/voice/game/approach_reverse.mp3',
  approachParallel: '/audio/voice/game/approach_parallel.mp3',
  approachDiagonal: '/audio/voice/game/approach_diagonal.mp3',
  enterGasStation: '/audio/voice/game/enter_gas_station.mp3',
  enterEvStation: '/audio/voice/game/enter_ev_station.mp3',
  driveStartElevator: '/audio/voice/game/drive_start_elevator.mp3',
  weatherRain: '/audio/voice/game/weather_rain.mp3',
  weatherFog: '/audio/voice/game/weather_fog.mp3',
  tunnelLights: '/audio/voice/game/tunnel_lights.mp3',
  saBurger: '/audio/voice/game/sa_burger.mp3',
  saFries: '/audio/voice/game/sa_fries.mp3',
  saIcecream: '/audio/voice/game/sa_icecream.mp3',
  saJuice: '/audio/voice/game/sa_juice.mp3',
  saToyCat: '/audio/voice/game/sa_toy_cat.mp3',
  saToyDino: '/audio/voice/game/sa_toy_dino.mp3',
  saToyDuck: '/audio/voice/game/sa_toy_duck.mp3',
  saToyPolice: '/audio/voice/game/sa_toy_police.mp3',
  saPlayCarousel: '/audio/voice/game/sa_play_carousel.mp3',
  saPlaySlide: '/audio/voice/game/sa_play_slide.mp3',
  fuelFull: '/audio/voice/game/fuel_full.mp3',
  chargeFull: '/audio/voice/game/charge_full.mp3'
} as const;

export function getElevatorPressUrl(floor: number): string {
  return `/audio/voice/elevator/press_${Math.max(3, Math.min(10, Math.round(floor)))}.mp3`;
}

export function getElevatorWrongUrl(floor: number): string {
  return `/audio/voice/elevator/wrong_${Math.max(1, Math.min(10, Math.round(floor)))}.mp3`;
}

export function getElevatorGoingUrl(floor: number): string {
  return `/audio/voice/elevator/going_${Math.max(3, Math.min(10, Math.round(floor)))}.mp3`;
}

export function getElevatorArrivedUrl(floor: number): string {
  return `/audio/voice/elevator/arrived_${Math.max(3, Math.min(10, Math.round(floor)))}.mp3`;
}

const KEYWORD_MATCHERS: Array<[string, string]> = [
  // Core gameplay events
  ['停车成功', GAME_VOICE_URLS.parkSuccess],
  ['小吊车来帮忙', GAME_VOICE_URLS.craneRescue],
  ['救援小吊车', GAME_VOICE_URLS.craneRescue],
  ['自动巡航已开启', GAME_VOICE_URLS.cruiseOn],
  ['马上到车位', GAME_VOICE_URLS.cruiseArrive],
  ['现在是红灯', GAME_VOICE_URLS.redLight],
  ['电量偏低', GAME_VOICE_URLS.lowBattery],
  ['油量不多', GAME_VOICE_URLS.lowFuel],
  ['自动扣费成功', GAME_VOICE_URLS.tollEtc],
  ['爱心通道放行', GAME_VOICE_URLS.tollFree],
  ['取卡成功', GAME_VOICE_URLS.tollManual],
  ['闪电充电完成', GAME_VOICE_URLS.chargeDone],
  ['92号汽油已加满', GAME_VOICE_URLS.fuel92],
  ['95号高标号汽油加满', GAME_VOICE_URLS.fuel95],
  ['美味汉堡', GAME_VOICE_URLS.eatBurger],
  ['鲜榨果汁', GAME_VOICE_URLS.eatJuice],
  ['草莓雪糕', GAME_VOICE_URLS.eatIcecream],

  // Handcrafted Levels 1–8 intros
  ['洛圣都林荫大道', GAME_VOICE_URLS.introL1],
  ['长途市中心金融大道', GAME_VOICE_URLS.introL2],
  ['星光外国语学校与大环岛', GAME_VOICE_URLS.introL3],
  ['超大地下商业车库', GAME_VOICE_URLS.introL4],
  ['300 米超长城际高速公路', GAME_VOICE_URLS.introL5],
  ['山谷大道出发', GAME_VOICE_URLS.introL6],
  ['城市实验学校驶入立体停车大楼', GAME_VOICE_URLS.introL7],
  ['超长摩天空中大桥', GAME_VOICE_URLS.introL8],

  // Handcrafted Levels 1–8 road voice triggers
  ['前方经过阳光实验小学', GAME_VOICE_URLS.trigL1V1],
  ['向右打方向驶入 45 度斜方车位', GAME_VOICE_URLS.trigL1V2],
  ['右侧是市第一中学', GAME_VOICE_URLS.trigL2V1],
  ['红灯停绿灯行，注意观察红绿灯', GAME_VOICE_URLS.trigL2V2],
  ['左侧是星光外国语学校', GAME_VOICE_URLS.trigL3V1],
  ['前方进入商业大环岛', GAME_VOICE_URLS.trigL3V2],
  ['正在下坡进入地下车库', GAME_VOICE_URLS.trigL4V1],
  ['前方 ETC 自动通道', GAME_VOICE_URLS.trigL5V1],
  ['右侧是山谷希望小学', GAME_VOICE_URLS.trigL6V0],
  ['右侧是半山加油站', GAME_VOICE_URLS.trigL6V1],
  ['到达二层停车平台', GAME_VOICE_URLS.trigL7V1],
  ['到达摩天大楼停机坪', GAME_VOICE_URLS.trigL8V1],

  // Levels 9–100 universal parking-mode intros
  ['本次任务是斜方位停车', GAME_VOICE_URLS.introModeDiagonal],
  ['本次任务是侧方停车', GAME_VOICE_URLS.introModeParallel],
  ['本次任务是倒车入库', GAME_VOICE_URLS.introModeReverse],

  // Crisp <2s driving start & real-time event interrupt prompts
  ['出发吧！请开进前方停车位', GAME_VOICE_URLS.driveStart],
  ['出发吧！前方车位请倒车入库', GAME_VOICE_URLS.driveStartReverse],
  ['出发吧！前方车位请侧方停车', GAME_VOICE_URLS.driveStartParallel],
  ['出发吧！请开进前方斜方车位', GAME_VOICE_URLS.driveStartDiagonal],
  ['到停车场啦！请倒车入库', GAME_VOICE_URLS.approachReverse],
  ['到停车场啦！请侧方停车', GAME_VOICE_URLS.approachParallel],
  ['到停车场啦！请停进发光车位', GAME_VOICE_URLS.approachDiagonal],
  ['到加油站啦', GAME_VOICE_URLS.enterGasStation],
  ['到充电站啦', GAME_VOICE_URLS.enterEvStation],
  ['请开进前方汽车电梯', GAME_VOICE_URLS.driveStartElevator],
  ['快打开雨刮器和近光灯', GAME_VOICE_URLS.weatherRain],
  ['快打开车灯照亮前方', GAME_VOICE_URLS.weatherFog],
  ['进入隧道啦', GAME_VOICE_URLS.tunnelLights],
  ['美味大汉堡', GAME_VOICE_URLS.saBurger],
  ['黄金脆薯条', GAME_VOICE_URLS.saFries],
  ['草莓冰淇淋', GAME_VOICE_URLS.saIcecream],
  ['鲜榨大橙汁', GAME_VOICE_URLS.saJuice],
  ['招财小猫咪摆在车里', GAME_VOICE_URLS.saToyCat],
  ['绿色小恐龙摆在车里', GAME_VOICE_URLS.saToyDino],
  ['摇摆小黄鸭摆在车里', GAME_VOICE_URLS.saToyDuck],
  ['帅气小警车摆在车里', GAME_VOICE_URLS.saToyPolice],
  ['坐上旋转木马', GAME_VOICE_URLS.saPlayCarousel],
  ['玩彩虹滑梯', GAME_VOICE_URLS.saPlaySlide],
  ['油箱已经加满啦', GAME_VOICE_URLS.fuelFull],
  ['电量已经充满啦', GAME_VOICE_URLS.chargeFull]
];

/**
 * Resolve any game voice text to its pre-generated studio gentle-female MP3 asset URL(s)
 */
export function resolveVoiceUrlsForText(text: string): string[] | null {
  if (!text) return null;
  for (const [needle, url] of KEYWORD_MATCHERS) {
    if (text.includes(needle)) {
      return [url];
    }
  }
  return null;
}
