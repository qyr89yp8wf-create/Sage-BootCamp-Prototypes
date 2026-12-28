window.__VITAMIN_ANNOTATION_CONFIG__={
  "version": 1,
  "scope": "prd2-v2",
  "title": "图文评测与推理",
  "runtime": {
    "initialMode": "preview"
  },
  "annotations": [
    {
      "id": "I01",
      "blockId": "I01",
      "page": "#/data/datasets",
      "moduleName": "数据集列表",
      "type": "interaction",
      "target": {
        "selector": ".ant-table"
      },
      "markdown": "点击图文预览，分页核对已发布的输入、参考与评分要求。",
      "sourceRefs": [
        "R03"
      ]
    },
    {
      "id": "I02",
      "blockId": "I02",
      "page": "#/data/datasets/create",
      "moduleName": "视觉理解数据注册",
      "type": "interaction",
      "target": {
        "selector": "#vision-input"
      },
      "markdown": "选择视觉理解，导入 JSONL 和图片。按文件和行修正错误后重新校验；评测集需要参考，推理集允许只有输入。发布后在相应用途的选择器中查找。",
      "sourceRefs": [
        "R01",
        "R02",
        "R04"
      ]
    },
    {
      "id": "I03",
      "blockId": "I03",
      "page": "#/model/apikeys",
      "moduleName": "外部模型接入",
      "type": "interaction",
      "target": {
        "selector": "main"
      },
      "markdown": "按服务与模型标记模态，凭据沿用已有管理方式。视觉能力需要用单图、多图与异常响应分别验证。",
      "sourceRefs": [
        "R11"
      ]
    },
    {
      "id": "I04",
      "blockId": "I04",
      "page": "#/inference/verify",
      "moduleName": "在线推理",
      "type": "interaction",
      "target": {
        "selector": "#vision-chat"
      },
      "markdown": "选图文模型，添加图片并预览，输入问题并发送。追问沿用会话上下文。在对比模式对每个模型分别检查图片能力。",
      "sourceRefs": [
        "R08"
      ]
    },
    {
      "id": "I05",
      "blockId": "I05",
      "page": "#/inference/batch/create",
      "moduleName": "批量提交",
      "type": "interaction",
      "target": {
        "selector": "form"
      },
      "markdown": "选择已发布推理集和外部服务，设置并发。保存为草稿，或提交后由平台按样本排队，逐条调用模型 API。",
      "sourceRefs": [
        "R09"
      ]
    },
    {
      "id": "I06",
      "blockId": "I06",
      "page": "#/inference/batch",
      "moduleName": "批量结果",
      "type": "interaction",
      "target": {
        "selector": ".ant-table"
      },
      "markdown": "超时、限流等可恢复错误按任务配置自动重试，已成功的样本不再请求。可分别下载完整推理结果集和 Badcase 集。",
      "sourceRefs": [
        "R06",
        "R10"
      ]
    },
    {
      "id": "I07",
      "blockId": "I07",
      "page": "#/model/testing/create",
      "moduleName": "新建评测",
      "type": "interaction",
      "target": {
        "selector": "form"
      },
      "markdown": "通用评测使用已验证公开基准；自定义评测选择已发布的图文题及评分方式。每次任务绑定一个模型。",
      "sourceRefs": [
        "R03",
        "R05",
        "R12"
      ]
    },
    {
      "id": "I08",
      "blockId": "I08",
      "page": "#/model/testing",
      "moduleName": "评测任务",
      "type": "interaction",
      "target": {
        "selector": ".ant-table"
      },
      "markdown": "打开报告或样本明细。任务对比沿用现有入口，将两次任务的模型与输入、评分条件逐项核对。",
      "sourceRefs": [
        "R07",
        "R12"
      ]
    },
    {
      "id": "I09",
      "blockId": "I09",
      "page": "#/model/testing/report",
      "moduleName": "逐题下钻",
      "type": "interaction",
      "target": {
        "selector": ".vision-report"
      },
      "markdown": "区分低分与调用失败。按题查看输入图片、模型回答、参考答案和评分依据，展开可查单次响应状态。",
      "sourceRefs": [
        "R06",
        "R07"
      ]
    },
    {
      "id": "I10",
      "blockId": "I10",
      "page": "#/model/testing/compare/result",
      "moduleName": "同题对比",
      "type": "interaction",
      "target": {
        "selector": "main"
      },
      "markdown": "选择候选模型，按相对基线的提升、退化、持平或缺测筛选。展开题目核对原图、参考答案和评分依据。评分条件不同时提示核对各任务报告。",
      "sourceRefs": [
        "R07",
        "R12"
      ]
    }
  ]
};