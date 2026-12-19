# 手写脚本示例：这个文件不会由 StageLab 自动生成，也不会被覆盖。
# 你可以在「脚本」页直接编辑它，或新建自己的 .rpy 文件。

# 为舞台演出准备的自定义转场：比默认 fade 更慢一些。
define stage_slow_fade = Fade(0.8, 0.3, 0.8)

# 用法示例（可在任意舞台的「背景切换」中手动引用）：
#   scene expression "bg/rooftop_night.svg" with stage_slow_fade
