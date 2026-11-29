# Project Guidance

## User Preferences

- Chinese interface and outputs; reply drafts in the customer's original language with Chinese decision rationale
- Keep verification light; user wants a usable result quickly, and partial results must always be exportable
- Shadow reply drafts are only recorded and copied, never sent to customers
- Do not modify source spreadsheets; work from uploaded CSV files in access-controlled storage
- Raw evidence (phones, JIDs, balances, quotes) stays in a restricted admin-only layer; searchable layer holds de-identified content only
- Chinese interface, internal workbench
- Results first, no automated tests, partial results always exportable
- 处理方案中心的回复草稿使用客户原语言,决策理由用中文
- 方案内容只含脱敏内容,草稿只复制不外发
- 每日知识库更新以手动上传增量 CSV 为准,带 48 小时重叠窗口
- 个人使用、成熟、低风险;先影子运行 1-2 周
- 尽量少做测试、先出结果
- 中文界面;回复草稿使用客户原语言,决策理由用中文
- 回复建议只填入输入框或复制,由用户自己手动发送
- 界面使用中文
- 回复草稿保持客户原语言,决策理由使用中文
- 个人低风险使用,先影子运行 1-2 周
- 结果优先,部分成果始终可导出
- 中文界面
- 上传与整合在应用内完成,插件只负责输出已批准的回复建议
- 结果优先,少做测试
- 结果优先、少做测试,部分成果始终可导出
- 上传与存储优化不能影响已入库数据,已有数据无需重新上传
- 只需上传,其余全部自动;人工最多审批回复选项
- 已有数据无需重新上传
- 中文界面;回复草稿使用客户原语言,决策理由使用中文
- 结果优先，少做测试
- 只需上传，其余全部自动
- 先制定标准，再优化

## Accepted Requirements

- 上传并只读解析 13 份 CSV,按表头文字识别,不写死列号
- 数据字典与覆盖报告
- (群 JID, 消息 ID) 去重,编辑版本链,撤回不当现行事实,缺失证据标「关键证据缺失」
- 四类角色识别:发言人角色、事项负责人、对客回复人、有权拍板人
- 以事件为单位的脱敏案例库,含时间线与状态
- 冲突与人工升级清单,指定场景一律转人
- 影子回复,只记录不外发
- 评测用例、评分和版本变更记录,快照与回滚
- 增量读取带 48 小时重叠窗口,每周审核
- 随时可导出已有成果的交接包,含执行手册 v2(工作标准、流程、验收标准)
- 不要测试,要结果,半成品也能拿到
- 整理处理方案中心(标准版本),通过分析 13 份表格里的案例结果得出最优回复方案,每次提供 1-3 个选项
- 知识库每天根据谷歌文档更新补充更新,先做项目规划整理
- 智能提示回复模板的思路先跟用户确认再开始,本期不构建
- 回复前先判断依据是否足够,不足就转人工、不编造
- 每条方案标明出处和批准状态,只有已批准的才会被插件使用
- 一键导出插件知识包:已批准方案、群名与客户对应表、必须转人工清单,不含买家个人信息和其他客户报价
- 本地 Chrome 插件(Manifest V3,仅 web.whatsapp.com,只读 DOM,不用非官方接口)
- 群名匹配客户,输入框旁显示 1-3 个带依据的建议,点选只填入输入框,永不自动发送
- 聊天内容留在本地不上传;必须转人工事项只提示转人工;一键总开关;群名对不上不显示建议;默认不调用外部 AI
- 断点续读:每群记录最后消息 ID 和时间,按(群,消息ID)去重,回看 48 小时,超出范围标「同步记录未见」
- 记录用户选了哪个建议、怎么改的,供审核后优化
- 环境无法交付插件时退回按群名排好建议、可一键复制的页面(本次同时提供)
- 少做测试、先出结果
- 说明没有网站时怎么打开、怎么开始使用这个项目
- 提供一个手动更新按钮
- 上传和数据库整合都在应用内完成,插件只负责输出
- 优化上传和存储方式,减少存储增长和失败,让上传能顺利完成、可续传且不重复写入
- 只需上传聊天记录，案例、规则、回复模板、回复选项、群映射和插件知识包全部自动生成
- 用户最多只需一键或批量审批回复选项
- 已导入的 13 份上传无需重新上传即可自动补跑
- 自动处理分步进行、可断点续跑，不因容量或计算上限失败
- 插件自动同步应用中最新的已批准选项，不再手动导出导入 JSON
- 保留脱敏规则和必须转人工规则
- 先制定上传文件的读取格式标准
- 根据应用里已有的读取报告制定标准，不要求重新提供文件
- 按标准检查已上传文件的读取格式，并给出报告

## Verified Commands

- **typecheck**: `cd src/frontend && pnpm typecheck`
- **fix**: `cd src/frontend && pnpm fix`
- **build**: `pnpm bindgen && mops build`

## Learnings

- 插件关键词匹配(ASCII 拉丁关键词使用词边界)需在 lib/pluginPack.ts、lib/suggestionEngine.ts(keywordInText)、lib/extension/contentScript.ts(inText)三处保持一致
- 内嵌插件脚本的 String.raw 中不要使用反引号和 ${
- 反馈记录导入前端按 500 条分批提交(useImportFeedbackRecords)
- Motoko 中 label 为保留字,使用 humanLabel
- 本地测试中,导入日志文件后需点击「确认导入」才会写入
- 首页指引(components/overview/GettingStartedGuide.tsx)里的链接名称不要与侧边栏导航名称(NAV_ITEMS)或「前往上传页」重名,否则已保存的浏览器流程会找不到唯一目标。
- 页头「手动更新」入口在 Layout.tsx,首页指引和插件页每日更新面板的「手动更新」均指向 /upload。
- 上传收尾(finishUpload)曾因全量重扫 rawRows 和 messages 导致 IC0532 内存增长失败;跨文件汇总(registerUnmatchedAfterUpload)应只在全部文件完成后执行一次。
- 上传页重型统计(数据字典、覆盖报告、总览)不要在每个文件完成后刷新。
- 上传收尾 finishUpload 现为常量开销;跨文件汇总改由管理员接口 runCrossFileSummary 在全部文件完成后执行(重复调用直到 backfillDone)。
- 去重使用紧凑 Nat64 哈希并校验、探测冲突,旧的长键索引仅作只读回退;待迁移文件为 migrations/20261127_092000.mo。
- 上传页重型查询(数据字典、覆盖报告)由 useUploadBusy 门控,上传期间不刷新,结束后刷新一次。
- 上传队列分批为 1500 行/约 900000 字节,支持退避重试、「收尾中」阶段,并通过 listOpenUploads/getUploadProgress 续传。
- 上传收尾遇到 IC0532(内存或 cycles 不足)时,上传队列(useUploadRunner.ts)会调用 useCompactStorage().compactAll() 清理后重试一次 finishUpload。
- 后端 Ingest.compactStep(lib/ingest.mo)经管理员接口 compactLegacyStorage 分片清理已完成会话的 chunkLog 和旧长键索引(先镜像到紧凑哈希索引再删除,去重不受影响);需在 backfillDone 之后才会清旧索引。
- 若 IC0532 仍持续出现,说明项目 canister 的 cycles 余额本身不足,需要在平台侧充值。
- 上传后自动流水线在 lib/pipeline.mo 与 mixins/pipeline.mo(runPipelineStep 有界可续跑,processedEvents 去重);前端驱动在 hooks/usePipeline.ts(useAutoPipeline 在 Layout 挂载,模块单例加 navigator.locks,上传期间等待)。
- 回复选项审批页为 /approvals(pages/ApprovalsPage.tsx, components/approvals/);转人工选项 draftText 为空,不可批准,也不进知识包。
- 插件自动同步:GET /plugin/pack(lib/plugin.mo handlePackHttp),密钥通过 x-plugin-key 传递,只存哈希;插件 backgroundScript.ts 的 TOPIC_KEYWORDS 需与后端 pipeline.mo 的主题词保持一致。
- Motoko 模块级 let 必须是静态常量,不要写 90 * dayNs 这类运算(M0014)。
- 前端使用 lib/types 的 PageOf,不要用自动编号的 Page_N 绑定类型。
- 读取格式标准页为 /read-standard(pages/ReadStandardPage.tsx, components/standard/);标准与对照报告在后端 lib/read-standard.mo,通过 getReadStandard/getReadReport/getReadReportProgress/runReadReportStep 提供,报告有界分步扫描,Layout 挂载 useRunReadReport(true) 自动生成。
- read-standard.mo 复制了 ingest.mo 的 specFor 表头关键词;前端 analysis.ts expectedConformance 复制了 read-standard.mo 规则,改表头词时三处保持同步。
- 存储的 headerRowIndex 已是从 1 开始,显示时不要再加 1。
- 后台不可用提示在 lib/backendError.ts(BACKEND_UNAVAILABLE_MESSAGE、isBackendUnavailableError);交接包在 components/export/PackagePanel.tsx 与 packageDocs.ts,写入 standards/read_standard_v1.md 和 standards/read_report_latest.md。
