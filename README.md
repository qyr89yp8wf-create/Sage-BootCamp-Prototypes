# Sage BootCamp 二期原型

[进入二期原型导航](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/hub/)

| 版本 | 原型 | 页面入口 |
| --- | --- | --- |
| V2.1.1 | PRD1 多模态训练 | [数据集注册](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/dataset-form.html) · [模型训练](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/training.html) |
| V2.1.1 | PRD2 图文推理 | [在线推理](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/v2.1.1/prd2-inference/index.html#/inference/verify) · [批量推理](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/v2.1.1/prd2-inference/index.html#/inference/batch) |

## 本地预览

在仓库根目录运行 `python -m http.server 8011 --bind 127.0.0.1`，访问 [二期原型导航](http://127.0.0.1:8011/hub/)。每个原型使用各自的演示数据。保留根目录中的 PRD1 入口和原有页面文件名。后续原型放在对应版本的独立目录，并在 `hub/index.html` 和本页添加入口。

## PRD1 图文数据注册与 SFT 训练

[打开在线原型](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/)

从「我的数据集」进入，可体验图文数据集注册、样本预览和发布，再创建 SFT 训练任务，查看任务详情与训练指标。

## 页面直达

- [新建数据集](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/dataset-form.html)
- [模型训练列表](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/training.html)
- [创建训练任务](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/training-form.html)
- [我的模型](https://qyr89yp8wf-create.github.io/Sage-BootCamp-Prototypes/models.html)

## 视觉规范

[PRD1 Design Token](./PRD1-Design-Token.md) 记录本期原型的字体、字号、字重、颜色、间距、圆角和表格尺寸。设计和开发可按组件查用，例如主列表与表单内表格各用什么行高、上传校验标签如何配色。评审和测试可据此核对各页面的视觉一致性。
