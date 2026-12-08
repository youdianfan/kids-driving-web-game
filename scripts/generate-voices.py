import asyncio
import os
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio" / "voice"

# 温柔甜美儿童早教女声（Microsoft Neural Studio Voices）
ZH_VOICE = "zh-CN-XiaoxiaoNeural"   # 晓晓：温柔自然、亲切甜美、最适合儿童早教引导
EN_VOICE = "en-US-JennyNeural"      # Jenny：纯正美式温柔女声，自然拼读发音清晰动听

ALPHABET_WORDS = [
    ("a", "A, Apple"),
    ("b", "B, Bus"),
    ("c", "C, Car"),
    ("d", "D, Dog"),
    ("e", "E, Elephant"),
    ("f", "F, Fish"),
    ("g", "G, Giraffe"),
    ("h", "H, House"),
    ("i", "I, Ice Cream"),
    ("j", "J, Juice"),
    ("k", "K, Kite"),
    ("l", "L, Lion"),
    ("m", "M, Moon"),
    ("n", "N, Nest"),
    ("o", "O, Orange"),
    ("p", "P, Panda"),
    ("q", "Q, Queen"),
    ("r", "R, Rocket"),
    ("s", "S, Sun"),
    ("t", "T, Train"),
    ("u", "U, Umbrella"),
    ("v", "V, Van"),
    ("w", "W, Whale"),
    ("x", "X, Xylophone"),
    ("y", "Y, Yacht"),
    ("z", "Z, Zebra"),
]

# (relative_path, text, voice, rate, pitch)
CLIPS = []

# 1. 26个英文字母自然拼读连读 (A, Apple .. Z, Zebra)
for key, phrase in ALPHABET_WORDS:
    CLIPS.append((f"abc/{key}.mp3", phrase, EN_VOICE, "-4%", "+2Hz"))

# 2. ABC 启蒙短促温柔中文连接词
ABC_ZH_CLIPS = [
    ("abc/prompt_find.mp3", "请找出"),
    ("abc/prompt_next.mp3", "再找找"),
    ("abc/praise_great.mp3", "真棒！"),
    ("abc/praise_all_done.mp3", "全对啦！"),
    ("abc/go_drive.mp3", "出发咯！"),
    ("abc/oops_this_is.mp3", "这是"),
]
for rel, text in ABC_ZH_CLIPS:
    CLIPS.append((rel, text, ZH_VOICE, "+4%", "+4Hz"))

# 3. 游戏核心驾驶、交规、加油、服务区与停车语音（全温柔女声）
GAME_ZH_CLIPS = [
    ("game/park_success.mp3", "哇，宝贝真棒呀！停车成功啦！"),
    ("game/crane_rescue.mp3", "小吊车来帮忙啦！稳稳把小汽车放回安全车道上哦！"),
    ("game/cruise_on.mp3", "自动巡航已开启！"),
    ("game/cruise_arrive.mp3", "马上到车位啦！自动巡航已自动减速停下！"),
    ("game/red_light.mp3", "哎呀，现在是红灯哦！记住红灯停、绿灯行，下次我们一起等绿灯亮了再走吧！"),
    ("game/low_battery.mp3", "小电车电量偏低啦，记得去绿色充电站充充电哦！"),
    ("game/low_fuel.mp3", "小汽车油量不多啦，路过加油站可以去加满油哦！"),
    ("game/toll_etc.mp3", "嘀！自动扣费成功，栏杆抬起，欢迎通行！"),
    ("game/toll_free.mp3", "嘀！小小驾驶家爱心通道放行，快通过吧！"),
    ("game/toll_manual.mp3", "取卡成功！栏杆抬起来啦，快开过去吧！"),
    ("game/charge_done.mp3", "闪电充电完成！电量百分百，继续出发吧！"),
    ("game/fuel_92.mp3", "92号汽油已加满！经济实惠，继续安心出发吧！"),
    ("game/fuel_95.mp3", "95号高标号汽油加满啦！获得15秒劲享加速增益！"),
    ("game/eat_burger.mp3", "司机下车去餐厅吃美味汉堡，活力值瞬间满满！"),
    ("game/eat_juice.mp3", "司机下车去餐厅喝鲜榨果汁，活力值瞬间满满！"),
    ("game/eat_icecream.mp3", "司机下车去餐厅吃草莓雪糕，活力值瞬间满满！"),
    # 1~8关专属开场与路况语音
    ("game/intro_l1.mp3", "欢迎来到洛圣都林荫大道！前方会经过阳光实验小学和公交车，注意减速慢行并停进终点车位！"),
    ("game/intro_l2.mp3", "进入市中心金融大道！途经市第一中学和红绿灯路口，礼让公交车，最后完成侧方停车！"),
    ("game/intro_l3.mp3", "驾驶豪华越野车沿大道出发，经过星光外国语学校和大环岛，在停车场入口取卡抬杆吧！"),
    ("game/intro_l4.mp3", "驾驶纯电轿跑沿缓坡进入超大地下商业车库，途经超充站后完成倒车入库！"),
    ("game/intro_l5.mp3", "驶入城际高速公路！可以加速体验极速行驶，通过自动收费站后驶入前方服务区！"),
    ("game/intro_l6.mp3", "驾驶重型皮卡从山谷大道出发，经过山谷希望小学后攀爬盘山弯道，直达山顶观景台！"),
    ("game/intro_l7.mp3", "沿城区大道经过城市实验学校驶入立体停车大楼，爬上二层平台完成倒车入库！"),
    ("game/intro_l8.mp3", "驾驶警车驶上摩天空中大桥！俯瞰都市天际线，取卡过闸并在屋顶停机坪倒车入库！"),
    ("game/trig_l1_v1.mp3", "前方经过阳光实验小学，注意校园区域减速礼让行人！"),
    ("game/trig_l1_v2.mp3", "到达终点啦！向右打方向驶入斜方车位！"),
    ("game/trig_l2_v1.mp3", "右侧是市第一中学，校园路段请减速慢行！"),
    ("game/trig_l2_v2.mp3", "红灯停绿灯行，注意观察红绿灯再通过路口！"),
    ("game/trig_l3_v1.mp3", "左侧是星光外国语学校，请注意控制车速！"),
    ("game/trig_l3_v2.mp3", "前方进入商业大环岛，向右并入逆时针绕行！"),
    ("game/trig_l4_v1.mp3", "正在下坡进入地下车库，注意限高杆与缓坡！"),
    ("game/trig_l5_v1.mp3", "前方自动收费通道，靠近自动扣费抬杆！"),
    ("game/trig_l6_v0.mp3", "右侧是山谷希望小学，经过校园路段请慢行！"),
    ("game/trig_l6_v1.mp3", "右侧是半山加油站，油量不足可以停靠加油！"),
    ("game/trig_l7_v1.mp3", "到达二层停车平台，切换俯视视角轻松倒车入库！"),
    ("game/trig_l8_v1.mp3", "到达摩天大楼停机坪，稳稳完成倒车入库！"),
    # 9~100关通用三种停车模式开场语音
    ("game/intro_mode_diagonal.mp3", "准备出发啦！本次任务是斜方位停车，祝你安全平稳入库！"),
    ("game/intro_mode_parallel.mp3", "准备出发啦！本次任务是侧方停车，祝你安全平稳入库！"),
    ("game/intro_mode_reverse.mp3", "准备出发啦！本次任务是倒车入库，祝你安全平稳入库！"),
    # 精简2秒内开局发车与实时事件打断提示语音
    ("game/drive_start.mp3", "出发吧！请开进前方停车位！"),
    ("game/drive_start_reverse.mp3", "出发吧！前方车位请倒车入库！"),
    ("game/drive_start_parallel.mp3", "出发吧！前方车位请侧方停车！"),
    ("game/drive_start_diagonal.mp3", "出发吧！请开进前方斜方车位！"),
    ("game/approach_reverse.mp3", "到停车场啦！请倒车入库！"),
    ("game/approach_parallel.mp3", "到停车场啦！请侧方停车！"),
    ("game/approach_diagonal.mp3", "到停车场啦！请停进发光车位！"),
    ("game/enter_gas_station.mp3", "到加油站啦，可以加满油哦！"),
    ("game/enter_ev_station.mp3", "到充电站啦，可以充满电哦！"),
    ("game/drive_start_elevator.mp3", "出发吧！请开进前方汽车电梯！"),
    # 天气与隧道温柔提醒语音
    ("game/weather_rain.mp3", "下雨啦，快打开雨刮器和近光灯吧！"),
    ("game/weather_fog.mp3", "起雾啦，快打开车灯照亮前方吧！"),
    ("game/tunnel_lights.mp3", "进入隧道啦，记得打开车灯哦！"),
    # 3岁+大型综合服务区美食/超市/游乐区温柔女声朗读
    ("game/sa_burger.mp3", "买一个美味大汉堡，活力满满！"),
    ("game/sa_fries.mp3", "来一份黄金脆薯条，活力满满！"),
    ("game/sa_icecream.mp3", "吃一个草莓冰淇淋，甜甜蜜蜜！"),
    ("game/sa_juice.mp3", "喝一杯鲜榨大橙汁，活力满满！"),
    ("game/sa_toy_cat.mp3", "招财小猫咪摆在车里啦，好可爱！"),
    ("game/sa_toy_dino.mp3", "绿色小恐龙摆在车里啦，太酷啦！"),
    ("game/sa_toy_duck.mp3", "摇摆小黄鸭摆在车里啦，嘎嘎嘎！"),
    ("game/sa_toy_police.mp3", "帅气小警车摆在车里啦，出发吧！"),
    ("game/sa_play_carousel.mp3", "哇！坐上旋转木马转圈圈，真开心！"),
    ("game/sa_play_slide.mp3", "咻！玩彩虹滑梯滑下来，太好玩啦！"),
    # 加满油 / 充满电限制提示温柔女声
    ("game/fuel_full.mp3", "油箱已经加满啦，不用再加油啦！"),
    ("game/charge_full.mp3", "电量已经充满啦，不用再充电啦！"),
]
for rel, text in GAME_ZH_CLIPS:
    CLIPS.append((rel, text, ZH_VOICE, "+3%", "+3Hz"))

# 4. 多层智能汽车垂直电梯交互短句（1F ~ 10F 全覆盖温柔女声）
for fl in range(3, 11):
    CLIPS.append((f"elevator/press_{fl}.mp3", f"请按 {fl} 楼按钮！", ZH_VOICE, "+4%", "+4Hz"))
    CLIPS.append((f"elevator/going_{fl}.mp3", f"电梯上升，前往 {fl} 楼！", ZH_VOICE, "+4%", "+4Hz"))
    CLIPS.append((f"elevator/arrived_{fl}.mp3", f"叮，{fl} 楼到了！请开出电梯停好车吧！", ZH_VOICE, "+4%", "+4Hz"))

for fl in range(1, 11):
    CLIPS.append((f"elevator/wrong_{fl}.mp3", f"这是 {fl} 楼哦，", ZH_VOICE, "+4%", "+4Hz"))


async def synth_one(sem: asyncio.Semaphore, rel: str, text: str, voice: str, rate: str, pitch: str):
    out_path = OUT_DIR / rel
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists() and out_path.stat().st_size > 200:
        return (rel, out_path.stat().st_size, True)
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                await comm.save(str(out_path))
                if out_path.exists() and out_path.stat().st_size > 200:
                    return (rel, out_path.stat().st_size, True)
            except Exception as exc:
                if attempt == 2:
                    return (rel, 0, False, str(exc))
                await asyncio.sleep(0.8 * (attempt + 1))
    return (rel, 0, False)


async def main():
    sem = asyncio.Semaphore(6)
    tasks = [synth_one(sem, *item) for item in CLIPS]
    results = await asyncio.gather(*tasks)
    ok = [r for r in results if r[2]]
    fail = [r for r in results if not r[2]]
    total_kb = sum(r[1] for r in ok) / 1024.0
    print(f"Generated {len(ok)}/{len(CLIPS)} gentle female MP3 voice assets ({total_kb:.1f} KB total)")
    if fail:
        print("FAILED:", fail)
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
