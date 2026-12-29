# 木星影像与运动图解

底图取自 [Hubble Jupiter Global Map 2019](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/)，发布于 2019 年 8 月 8 日。影像署名为 NASA, ESA, A. Simon (Goddard Space Flight Center), and M. H. Wong (University of California, Berkeley)。

从项目根目录运行 `node tools/jupiter.mjs 原始影像.tif`，输入为 [3600 × 1800 原图](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2019/08/STScI-01EVSV9A3VN7VYXN5H6Z1GDG93.tif)。导出宽度为 1024、2048、3600 的 WebP。预处理在南北端将邻近纬带逐渐过渡到纬向均色，填补极区缺测部分，再缩放、锐化和压缩。补绘区域不能用于推断极区结构。

原图中的大红斑是唯一的风暴定位依据。实时画面增强了局部色彩，重新计算光照。云带的相对运动参考 [NASA 的 Jets at Jupiter 图解](https://science.nasa.gov/photojournal/jets-at-jupiter/)。旋涡、喷流与自转使用不同的演示速度，前后帧取自同一张观测拼图。动画只说明方向，不代表连续实拍或真实风速。
