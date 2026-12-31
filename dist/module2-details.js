// 两个连续八拍的 IR 示例取自编排设计稿 v0.9，时间单位为秒。
Object.assign(window.FITGEN_MODULES.find(module => module.id === 2), {
  designUrl: "arrangement-agent/index.html",
  demos: [{
    title: "FLOW 45 · 单人原速格斗课",
    description: "先按教学顺序编排动作，再按出拳、踢腿和提膝的时刻配乐。跟练 45 分钟全课或看 96 秒精华。可逐拍对照音乐，也可并排复核本轮修订的 5 个动作。",
    url: "flow-45/index.html"
  }],
  overviewMeta: "编排设计 v0.9 · `fitgen-arrangement-v2`",
  overviewSections: [
    {
      title: "按训练阶段建立候选池",
      paragraphs: [
        "Agent 结合用户需求和音乐结构安排训练阶段 `plan_part`。每次 `section_id` 变化都开启新阶段。LLM 也可以在同一乐段内按教学需要细分，切点只能落在完整八拍的边界上。",
        "每个阶段按自己的教学意图、目标肌群、强度范围和冲击上限独立检索动作，单独保存无序的 `candidate_ids`。复练或进阶时，阶段计划还要指明沿用先前教过的哪个组合。"
      ]
    },
    {
      title: "怎样从动作库挑出一个真实素材",
      table: {
        headers: ["素材字段", "编排用途"],
        rows: [
          ["`clip_id`、`smplx_ref`", "用唯一 ID 选择一次完整播放，并定位其 SMPL-X 序列。"],
          ["`action_name`、`description`", "读出动作语义、复合动作顺序和这段素材实际完成的动作。"],
          ["`source_duration_sec`、`rate_range`", "判断完整周期能否在允许倍率内放入目标时段。"],
          ["`primary_muscles`、`energy_kj`", "结合目标肌群和整段素材的原速能耗选动作。标签来自模块 8。"],
          ["`intensity_met`", "指定 MET 区间时，选有原速强度估值且落入范围的素材。"],
          ["`impact`、`coordination`", "按冲击程度和协调难度组织引入、加强与恢复。"]
        ]
      },
      paragraphs: ["关系图中，`mirror_id` 将右侧提膝与对应的左侧素材配对。`variation_of` 从变式指向基础动作。要给已教的提膝加双臂上举，可从基础素材反查这个变式。"]
    },
    {
      title: "LLM 如何用 MotionGraph 编排舞步",
      paragraphs: [
        "LLM 从本阶段候选池起草逐八拍舞步，决定动作的顺序和完整播放次数。复练沿用已教顺序，进阶在对应位置换入已标注的变式。MotionGraph 逐对评估有向接缝，覆盖块内、跨八拍、跨阶段和静止后起动。LLM 根据反馈保留草案或局部改排。",
        "例如，LLM 已决定下一步练右侧，可以请 MotionGraph 评估本阶段池中哪些右侧素材能接在当前动作之后。若后面已有动作，换入素材时还要复查它与后一动作的接缝。"
      ]
    },
    {
      title: "如何为过渡和完整动作配时",
      paragraphs: [
        "MotionGraph 用 `cost` 描述连接代价，用 `duration_sec` 估计两个完整动作间需要额外预留的秒数。直连占 0 秒，需要过渡时在后一动作前写入带正时长的 `transition_request`。跨八拍时，这段时间计入后一完整八拍。",
        "扣除过渡后，用每次动作的原速时长除以分配时长。倍率须同时满足 0.8 至 1.2 和素材的 `rate_range`，所有条目连续填满八拍。配时失败时由 LLM 调整，再复查前后接缝。下游由模块 4 做逐拍变速，模块 5 在预留窗口生成过渡。",
        "当前原型按八拍导出候选池，使用预先提供的有向边和过渡秒数验证配时。按阶段召回并由 LLM 调用 MotionGraph 改排属于 v0.9 设计，接缝匹配、时长估计和过渡生成待实现。"
      ]
    },
    {
      title: "两个八拍如何播放",
      paragraphs: ["以下两个八拍取自 120 BPM 的示例，区间左闭右开。点肩素材原速为 2 秒，三次播放倍率均为 1.0。后一块横跨主歌和副歌，整块使用首个乐段所属阶段的候选池，复练已教动作。"],
      table: {
        headers: ["八拍与教学意图", "播放区间（秒）", "条目"],
        rows: [
          ["`block_004` · `teach`", "[12, 14)", "预留过渡：由站姿进入双手俯撑。"],
          ["`block_004` · `teach`", "[14, 16)", "完整播放一次交替点肩。"],
          ["`block_005` · `repeat`", "[16, 18)、[18, 20)", "依次播放两次同一素材，每次 2 秒。"]
        ]
      }
    },
    {
      title: "交给下游的逐八拍 IR",
      paragraphs: [
        "IR 只导出完整八拍。`music_grid_ref` 与 `block_id` 用于回查模块 1 的拍点和块类型。跨段八拍只写一次，`music_sections` 依上游顺序保留各段的 ID 和标签。播放器按原网格把 `partial_head`、`partial_tail` 和 `gap` 恢复为静止区间。",
        "`teaching_role` 按本块的教学目的取 `teach`、`repeat` 或 `null`。首次教新动作或新配合用 `teach`，复练用 `repeat`，没有明确教学意图时用 `null`。下游从 `start_sec` 起依次累加所有条目的正时长，恰好到达 `end_sec`。"
      ],
      code: `{
  "schema_version": "fitgen-arrangement-v2",
  "music_grid_ref": "song_001.eight.json",
  "blocks": [
    {
      "block_id": "block_004",
      "start_sec": 12.0,
      "end_sec": 16.0,
      "music_sections": [
        { "section_id": "section_01", "section_label": "verse" }
      ],
      "teaching_role": "teach",
      "items": [
        {
          "kind": "transition_request",
          "duration_sec": 2.0,
          "instruction": "从上一八拍结束时的站姿进入双手俯撑，为交替点肩做好准备"
        },
        { "kind": "motion", "clip_id": "plank_tap_02", "duration_sec": 2.0 }
      ]
    },
    {
      "block_id": "block_005",
      "start_sec": 16.0,
      "end_sec": 20.0,
      "music_sections": [
        { "section_id": "section_01", "section_label": "verse" },
        { "section_id": "section_02", "section_label": "chorus" }
      ],
      "teaching_role": "repeat",
      "items": [
        { "kind": "motion", "clip_id": "plank_tap_02", "duration_sec": 2.0 },
        { "kind": "motion", "clip_id": "plank_tap_02", "duration_sec": 2.0 }
      ]
    }
  ]
}`
    }
  ]
});
