Object.assign(window.FITGEN_MODULES.find(module => module.id === 5), {
  overviewSections: [
    {
      title: "对齐相邻动作",
      paragraphs: [
        "取过渡请求前后的两个动作 A 和 B。保留完整的 A，包括起跳后的落地缓冲。以 A 末帧为参考，将整段 B 旋转和平移，对齐身体朝向、地面高度和双踝中点的水平位置，同时保留 B 自身的移动轨迹。两段动作都映射到同一副 SOMA 30 关节骨架。"
      ]
    },
    {
      title: "用两端各 4 帧生成过渡",
      paragraphs: [
        "在 30 FPS 下取 A 最后 4 帧和 B 最初 4 帧。MotionBricks 读取骨盆的运动和全身关节姿态，预测过渡时长、骨盆轨迹和中间动作，无需输入音乐。",
        "模型以 4 帧为一个动作单元（token），本方案允许它在 6 至 16 个单元中自行选择。模块 2 的 `transition_request.duration_sec` 是编排时的预留时长。接入整曲时，用实际新增帧数复核这处接缝的配时。"
      ],
      links: [
        { label: "NVIDIA MotionBricks · SOMA 模型说明", url: "https://github.com/NVlabs/motionbricks/blob/54fc563aeaaf819a753d72cc9fdc6713989cdd43/docs/soma_model.md" }
      ]
    },
    {
      title: "接回 A 末帧和 B 首帧",
      paragraphs: [
        "裁去预测序列两端各 3 个边界帧，再将剩余序列的首尾姿态分别校正到 A 末帧和 B 首帧。拼接时只插入这两个端点之间的新帧。A 完整播完，B 从自己的首帧继续，两个公共端点各播放一次。"
      ]
    },
    {
      title: "三组接缝的实测时长",
      paragraphs: [
        "表中用新增帧数除以 30，得到过渡在时间轴上额外占用的秒数。演示中可逐帧比较三次插值和 MotionBricks 的脚步。例如慢深蹲接开合跳时，MotionBricks 的左右前脚掌在离地 7 厘米以内的水平路程分别约为 24 和 21 厘米。"
      ],
      table: {
        headers: ["动作 A → 动作 B", "新增帧数", "额外用时"],
        rows: [
          ["慢深蹲 → 开合跳", "20 帧", "0.67 秒"],
          ["俯身下探跳 → 相扑深蹲", "24 帧", "0.80 秒"],
          ["半蹲脉冲 → 登山跑", "40 帧", "1.33 秒"]
        ]
      }
    }
  ]
});
