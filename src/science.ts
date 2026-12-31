// Physical quantities are rounded for display. Keep illustrative model speeds
// and geometry separate from observed values in both the atlas and the viewer.
type Notes = {
  insight: string;
  gravity?: number;
  more: Record<string, string>;
  references: [string, string][];
};
const nasa = "https://science.nasa.gov/";
const messier = (n: number) =>
  nasa +
  "mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-" +
  n +
  "/";
function entry(insight: string, more: Notes["more"], path: string): Notes {
  return {
    insight,
    more,
    references: [
      ["NASA · 天文资料", path.startsWith("https:") ? path : nasa + path],
    ],
  };
}
function planet(
  id: string,
  insight: string,
  mass: string,
  density: string,
  gravity: string,
  escape: string,
): Notes {
  const notes = entry(
    insight,
    {
      质量: mass + " kg",
      平均密度: density + " g/cm³",
      赤道引力加速度: gravity + " m/s²",
      逃逸速度: escape + " km/s",
    },
    id + "/facts/",
  );
  notes.gravity = Number(gravity);
  notes.references.push([
    "JPL · 行星物理参数",
    "https://ssd.jpl.nasa.gov/planets/phys_par.html",
  ]);
  return notes;
}
export const science = {
  mercury: planet(
    "mercury",
    "水星每绕太阳两周，恰好相对恒星自转三周。试想站在同一座环形山上，太阳回到上一次正午的位置时，水星上的两个年头已经过去。这种规律叫作 3∶2 自旋轨道共振。",
    "3.301 × 10²³",
    "5.43",
    "3.70",
    "4.25",
  ),
  venus: planet(
    "venus",
    "云顶和地面像两座走速不同的钟。高空大气几天就能环绕金星一周，地表却要用去两百多个地球日。追踪紫外影像中云纹的移动，是测量这种大气超旋转的办法。",
    "4.867 × 10²⁴",
    "5.24",
    "8.87",
    "10.36",
  ),
  earth: planet(
    "earth",
    "观察地球边缘那道细蓝弧。阳光沿切线穿过的空气比垂直穿过时多得多，短波蓝光更容易被空气分子散射。到了晨昏线附近，经过长距离传播后，直射光中剩下的红橙色更明显。",
    "5.972 × 10²⁴",
    "5.51",
    "9.80",
    "11.19",
  ),
  mars: planet(
    "mars",
    "从轨道上辨认古河流，要看沟谷怎样汇合、沉积物怎样堆积。河流入湖时流速降低，会在河口留下扇状三角洲。杰泽罗陨石坑中的三角洲正是毅力号探测古环境的线索之一。",
    "6.417 × 10²³",
    "3.93",
    "3.71",
    "5.03",
  ),
  jupiter: planet(
    "jupiter",
    "对照红斑两侧的云丝，北侧向西，南侧向东。相邻纬度的喷流速度和方向不同，形成强烈的风切变。红斑内部的气体绕风暴中心循环，整场风暴还会相对周围云带缓慢漂移。",
    "1.898 × 10²⁷",
    "1.33",
    "24.79",
    "60.20",
  ),
  saturn: planet(
    "saturn",
    "观察光环时，可以用两种暗带辨别结构。卡西尼环缝沿整圈延伸，那里粒子相对稀少。土星的本影只遮住背向太阳的一段，改变日照角度就能看到阴影移动。",
    "5.683 × 10²⁶",
    "0.687",
    "10.44",
    "36.09",
  ),
  uranus: planet(
    "uranus",
    "一圈公转需要约 84 个地球年。至日附近，一极朝向太阳，另一极陷入极夜。再过大约四分之一个轨道周期，太阳直射点逐渐回到赤道，行星环在太阳方向看去几乎只剩一条线。",
    "8.681 × 10²⁵",
    "1.27",
    "8.87",
    "21.38",
  ),
  neptune: planet(
    "neptune",
    "深色斑点是大气中的大型涡旋。气流绕过涡旋时，一部分气体被迫抬升、冷却，甲烷凝结成明亮的高云。追踪这些伴随云的位置变化，可以估计不同纬度的风速。",
    "1.024 × 10²⁶",
    "1.64",
    "11.15",
    "23.56",
  ),
  moon: entry(
    "坑底有时比周围平原更暗，因为坑缘挡住了低角度的阳光。太阳升高后，这块阴影会缩短。换到全貌观察，仍然较暗的大片月海则主要反映玄武岩本身的低反射率。",
    {
      自转周期: "约 27.3 天",
      表面重力: "约地球的 1/6",
      大气: "极稀薄外逸层",
      表层: "月壤与岩屑",
    },
    "moon/facts/",
  ),
  sun: entry(
    "黑子中央最暗的区域叫本影。强磁场抑制热等离子体对流，局部温度低于周围光球，因而显得暗。沿日缘伸向外侧的日珥则是受磁场约束的等离子体。",
    {
      核心温度: "约 1,500 万 °C",
      活动周期: "约 11 年",
      赤道自转: "约 25 天",
      主要能源: "氢核聚变",
    },
    "sun/facts/",
  ),
  sirius: entry(
    "一颗白矮星的质量可以接近太阳，半径却只相当于地球。天狼星 B 表面的强引力会使逃出的光波长增加。测量光谱线的这种红移，可以独立估算它的质量。",
    {
      伴星类型: "白矮星",
      伴星质量: "约 1 个太阳质量",
      伴星表面引力: "约为地球的 35 万倍",
      测量手段: "引力红移",
    },
    "missions/hubble/measuring-a-white-dwarf-star/",
  ),
  vega: entry(
    "尘埃颗粒吸收织女星发出的光，再以更长波长的红外光释放能量。将测到的红外亮度与单颗恒星的预期亮度相减，就能找出环绕恒星的冷尘埃。",
    {
      光度: "约为太阳的 40 倍",
      星周结构: "碎屑盘",
      盘隙距恒星: "约 60 AU",
      演化阶段: "主序",
    },
    "missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/",
  ),
  betel: entry(
    "变暗可以发生在恒星表面，也可以发生在光到达我们之前。参宿四抛出的气体离开高温表面后逐渐冷却，形成尘埃。尘埃恰好穿过视线时，便遮去了部分可见光。",
    {
      异常变暗: "2019–2020 年",
      短光变周期: "约 400 天",
      演化阶段: "红超巨星阶段",
      预期结局: "核心坍缩超新星",
    },
    "missions/hubble/what-is-betelgeuse-inside-the-strange-volatile-star/",
  ),
  polaris: entry(
    "将连续几晚测得的亮度依次画在时间轴上，就能辨认重复起伏的光变曲线。造父变星的脉动周期和本征光度相关，天文学家据此估计光度，再和视亮度比较来推算距离。",
    {
      系统成员: "至少 3 颗",
      定位方向: "北天极附近",
      主要变化: "径向脉动",
      观测方法: "时序测光",
    },
    "missions/hubble/theres-more-to-the-north-star-than-meets-the-eye/",
  ),
  proxima: entry(
    "一颗本来很暗的红矮星也能在短时间内释放大量能量。磁场结构突然重排时，磁能转化成粒子的动能和热能。近距离绕行的行星会接收到一阵增强的高能辐射。",
    {
      质量: "约太阳的 1/8",
      演化阶段: "主序",
      活动类型: "耀斑",
      "比邻星 b 公转周期": "约 11.2 天",
    },
    "asset/hubble/proxima-centauri/",
  ),
  mw: entry(
    "我们身处银河系的薄盘中，朝盘面看去，视线穿过的恒星密集区很长，无数颗暗星的光叠成了银河。转向盘面上方，视线较快离开薄盘，看到的恒星就稀疏得多。",
    {
      太阳所在区域: "猎户臂附近",
      中央结构: "棒状核球",
      太阳绕行一周: "约 2.3 亿年",
      银心方向: "人马座",
    },
    "universe/galaxies/",
  ),
  m31: entry(
    "在可见光波段，星盘中的冷尘埃吸收并散射背景星光，留下弯曲的暗带。换到远红外波段，受恒星加热的尘埃自己也会发光，同一条暗带就可能变成明亮的环。",
    {
      所属星系群: "本星系群",
      视向: "高倾角",
      视星等: "约 3.1 等",
      暗带成分: "星际尘埃",
    },
    messier(31),
  ),
  m33: entry(
    "三角座星系的一处巨型恒星形成区叫 NGC 604。年轻恒星的紫外光使氢原子失去电子。电子重新与质子结合并向低能级跃迁时，气体会在特定波长发光，显露出云团的轮廓。",
    {
      所属星系群: "本星系群",
      恒星形成区: "NGC 604",
      该区跨度: "约 1,500 光年",
      视星等: "约 5.7 等",
    },
    messier(33),
  ),
  belt: entry(
    "主带并不均匀。某些轨道上的小行星每绕太阳几圈，就会再次以相近的几何关系经过木星。反复积累的引力扰动改变了轨道，在公转周期的分布中留下稀疏的柯克伍德空隙。",
    {
      形成时间: "约 46 亿年前",
      最大成员: "谷神星",
      主要类别: "C、S、M 型",
      主要扰动源: "木星",
    },
    "solar-system/asteroids/facts/",
  ),
  comet: entry(
    "彗尾随太阳照射而变化。远离太阳时，彗核大多沉寂。靠近太阳时，冰直接转变为气体，喷流还能对彗核施加微小推力，使实际轨道与只考虑引力时的预测略有差异。",
    {
      活动机制: "挥发物升华",
      尘埃尾动力: "太阳光压",
      离子尾动力: "太阳风与磁场",
      短周期彗星: "周期小于 200 年",
    },
    "solar-system/comets/facts/",
  ),
  blackhole: entry(
    "留意亮环两侧的亮度差。沿视线向我们运动的热气体，辐射会集中到前进方向，因而显得更亮。远离我们的一侧则更暗。这种相对论性增亮与光路弯曲共同塑造了画面。",
    {
      实例距离: "约 2.6 万光年",
      实例方向: "人马座",
      光路模型: "无自旋黑洞",
      亮度差异: "相对论性增亮",
    },
    "universe/black-holes/anatomy/",
  ),
  orion: entry(
    "看亮区边缘的暗色缺口。它们可能是挡住背景光的冷尘埃。红外线比可见光更容易穿过这些区域，让我们看见包裹在尘埃中的幼年恒星和正在形成行星的盘。",
    {
      星云类型: "发射星云",
      电离源: "年轻大质量恒星",
      视星等: "约 4 等",
      星周结构: "原行星盘",
    },
    messier(42),
  ),
  crab: entry(
    "橙红色细丝和内部蓝光记录着不同过程。细丝中的离子发出特定波长的谱线，内部高速电子受磁场作用改变方向，产生覆盖很宽波段的同步辐射。中心的脉冲星持续为它供能。",
    {
      中心天体: "脉冲星",
      自转频率: "约 30 Hz",
      视星等: "约 8.4 等",
      蓝光机制: "同步辐射",
    },
    messier(1),
  ),
  neutron: entry(
    "恒星核心坍缩时，物质向自转轴集中。角动量近似守恒使核心转得更快，就像滑冰者收拢双臂。遗留下来的中子星因而能在很短的时间内完成一次自转。",
    {
      外层结构: "固态星壳",
      核心状态: "尚未确定",
      强磁场亚型: "磁星",
      可见信号: "射电或 X 射线等",
    },
    "universe/stars/types/",
  ),
  pulsar: entry(
    "用一秒除以每秒转动的圈数，就能估算自转周期。蟹状星云脉冲星每转一周只需约 33 毫秒。连续记录到达时间，可以发现它在缓慢减速，损失的转动能为周围星云供能。",
    {
      实例自转周期: "约 33 ms",
      实例距离: "约 6,500 光年",
      辐射来源: "磁层中的粒子",
      爆发观测: "公元 1054 年",
    },
    "missions/hubble/the-crab-nebula/",
  ),
} satisfies Record<string, Notes>;

science.proxima.references.push([
  "NASA · 比邻星 b",
  nasa + "exoplanet-catalog/proxima-centauri-b/",
]);
science.blackhole.references.push([
  "NASA · 黑洞类型与质量",
  nasa + "universe/black-holes/types/",
]);
science.orion.references.push([
  "哈勃 · 原行星盘",
  nasa + "asset/hubble/close-up-of-proplyds-in-the-orion-nebula/",
]);
science.belt.references.push([
  "NASA · 主带与轨道共振",
  nasa + "learn/basics-of-space-flight/chapter1-3/",
]);
