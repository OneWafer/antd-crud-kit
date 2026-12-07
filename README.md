# antd-crud-kit

A schema-driven CRUD component toolkit for React, built on Ant Design.

基于 Ant Design 的配置式 CRUD 组件工具包，提供 `SchemaForm`、`SearchForm`、`ModalForm`、`DataTable`，以及可独立使用的 `FormFields`、`PasswordInput`。标准页面可直接使用配置式 `CrudPage`；需要自定义布局时，可组合基础组件并使用独立 `useCrud` Hook。两种入口共用请求与状态逻辑，不依赖 Umi、全局 Provider 或外部状态库。

当前仓库版本为 `0.0.0`，API 仍在迭代。

## 选择入口

| 需求                                 | 入口                                                    |
| ------------------------------------ | ------------------------------------------------------- |
| 常规查询、分页、新建编辑、删除与详情 | `CrudPage`，只传 `config`                               |
| 自由布局、业务流程或自定义错误 UI    | 独立 `useCrud` + 基础组件                               |
| 只需要表单或查询、弹窗、表格         | `SchemaForm` / `SearchForm` / `ModalForm` / `DataTable` |
| 在已有 antd Form 中复用字段或控件    | `FormFields` / `PasswordInput`                          |

选型补充：页面有消费列表数据的面板（概览计数、主从联动、详情抽屉等）时，直接用 `useCrud` + `DataTable` 组合读取 `crud.data`；`CrudPage` 不向外暴露列表数据，不要硬套。

## 安装

包发布到 npm 后，可在 React 项目中安装：

```sh
pnpm add antd-crud-kit "antd@^6.7.2" "react@^19" "react-dom@^19"
```

- 支持 React / React DOM 18 或 19，两者应使用匹配的版本。
- 要求 Ant Design `^6.7.2`，不支持 antd 5。
- package.json 声明的 Node.js 范围为 `^22.22.2 || ^24.15.0 || >=26.0.0`。
- 提供 ESM、CommonJS 和 TypeScript 类型声明。
- 应用入口需要引入 `antd-crud-kit/style.css`。

## 快速开始

标准 CRUD 页面只需一份配置。下方 `listAccounts` 是应用提供的业务服务，不是库内置请求；签名为 `(query, signal) => Promise<{ data: User[], total: number }>`。

```tsx
import type { CrudPageConfig } from 'antd-crud-kit'
import { CrudPage } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'
import { listAccounts } from './services'

interface User {
	id: number
	name: string
}
interface Filter {
	name: string
}
const config: CrudPageConfig<User, Filter> = {
	rowKey: 'id',
	initialFilter: { name: '' },
	request: { list: listAccounts },
	search: { fields: [{ name: 'name', label: '姓名', widget: 'Input' }] },
	table: { columns: [{ title: '姓名', dataIndex: 'name' }] }
}
export default function AccountPage() {
	return <CrudPage config={config} />
}
```

需要增删改时配置相应 `request` 和 `form`，详见下方 CrudPage 配置示例；复杂布局使用独立 Hook。

### 独立表单

以下示例使用 `SchemaForm` 配置字段、校验与提交：

```tsx
import { Button } from 'antd'
import { useState } from 'react'
import type { FormField } from 'antd-crud-kit'
import { SchemaForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface AccountValues {
	name: string
	email: string
}

const fields: FormField<AccountValues>[] = [
	{
		name: 'name',
		label: '姓名',
		widget: 'Input',
		rules: [{ required: true, message: '请输入姓名' }]
	},
	{
		name: 'email',
		label: '邮箱',
		widget: 'Input',
		rules: [
			{ required: true, message: '请输入邮箱' },
			{ type: 'email', message: '邮箱格式不正确' }
		]
	}
]

export default function AccountForm() {
	const [submitted, setSubmitted] = useState<AccountValues>()

	return (
		<SchemaForm<AccountValues>
			name='account-form'
			fields={fields}
			layout='vertical'
			columns={2}
			onFinish={setSubmitted}
		>
			<Button type='primary' htmlType='submit'>
				保存
			</Button>
			{submitted && <pre>{JSON.stringify(submitted, null, 2)}</pre>}
		</SchemaForm>
	)
}
```

## 组件

| 组件            | 用途                            | 主要配置                                                           |
| --------------- | ------------------------------- | ------------------------------------------------------------------ |
| `SchemaForm`    | 配置式表单                      | `fields`、`widgets`、`display`、`columns`、`labelWidth`、`actions` |
| `FormFields`    | 复用外层 Form 的独立字段组      | `fields`、`widgets`、`display`、`columns`、`columnGap`             |
| `PasswordInput` | 密码输入与安全随机生成          | `value`、`onChange`、`length`、`disabled`                          |
| `SearchForm`    | 查询栏，带搜索、重置与展开/收起 | `fields`、`onSearch`、`onReset`、`loading`                         |
| `ModalForm`     | 新建或编辑表单弹窗              | `fields`、`open`、`values`、`onOk`、`onCancel`                     |
| `DataTable`     | 表格与行操作栏                  | `rowKey`、`columns`、`dataSource`、`actions`                       |
| `CrudPage`      | 配置式查询、表格与 CRUD 流程    | `config`（请求、字段、列、详情、工具栏、行操作）                   |

### 与原生 antd 的默认差异

只替换组件名会改变下列行为，需要保持原样时按右列显式传参。

| 组件         | 默认行为                                                       | 保持原行为的写法                                                                         |
| ------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `DataTable`  | `size='small'`                                                 | 显式传原 `size`                                                                          |
| `DataTable`  | 无自定义 `render` 的列把 `null`、`undefined`、`''` 显示为 `--` | `emptyPlaceholder={null}`                                                                |
| `DataTable`  | `ellipsis: true` 的列溢出时用 Tooltip 替代原生 `title`         | 列上写 `ellipsis: { showTitle: true }`                                                   |
| `ModalForm`  | 点击遮罩不关闭                                                 | `mask={{ closable: true }}`                                                              |
| `ModalForm`  | 关闭时重置表单；`values` 只在打开时回填一次                    | 需要保留草稿时自行组合 `Modal` + `SchemaForm`                                            |
| `FormFields` | 视口 ≤575px 时强制单列                                         | 按 antd 断点切换：`const screens = Grid.useBreakpoint()`，`columns={screens.md ? 2 : 1}` |

### 表单配置

- `widget` 可传注册名称或组件本身（如 `widget: Input`）；`widgetProps` 传入控件属性。内置包括 `Input`、`Password`、`PasswordInput`、`TextArea`、`Select`、`Switch`、日期控件等；自定义名称通过 `widgets` 注入。字符串名称保留对应控件属性类型推导；直接组件分支不自动推导 `widgetProps`，可自行使用 `satisfies ComponentProps<typeof MyInput>` 检查属性。
- 直接组件须遵循 antd Form 控件约定（默认接收 `value` / `onChange`，并透传 `id`）；直接传 `Switch` / `Checkbox` 自动绑定 `checked`，其他控件可用 `valuePropName`、`getValueFromEvent` 等适配。组件在渲染函数外定义，避免输入时被重新挂载。
- `rules`、`initialValue`、`normalize`、`getValueProps` 等沿用 antd `Form.Item` 属性。
- `hidden: true` 仅视觉隐藏，保留字段注册、值和校验，隐藏字段仍会进入提交；`condition: { key, callback }` 根据字段值决定是否渲染，`visible: false` 静态卸载。卸载字段默认保留在 Form store，但不作为注册字段参与提交；删除敏感数据需业务显式清理。
- `display` 默认 `'grid'`，`columns` 默认 `2`，`span` 仅在 Grid 中跨列；`display='flex'` 自动换行，字段默认宽 `240px`，可用字段 `style.width` 覆盖。`columnGap` 默认 `16`；`block` 在两种布局下都独占整行。小屏默认单列。
- SchemaForm 的 horizontal 布局会估算统一标签宽度，可用 `labelWidth` 或 `labelCol` 覆盖；`actions` 渲染在字段布局内，`children` 渲染在布局外。
- `FormFields` 不创建 Form，复用最近的 antd Form 上下文，可将多个字段组置于同一个 Form 或 Form.List 内；标签布局、初始值、禁用、校验与提交由外层 Form 管理，注册控件与布局配置分别传给各组。

### 控件适配约定

自定义控件放在 `src/form-controls/<ControlName>/`，不反向依赖 SchemaForm；字段、类型和内置注册表属于字段层。直接组件默认接收 `value/onChange`，透传 `id`（或输入 ref）以支持标签、聚焦与定位。Switch/Checkbox 自动使用 `checked`；Upload 需要显式绑定 `fileList` 并取事件中的文件列表：

```tsx
import type { FormField } from 'antd-crud-kit'

const uploadField: FormField = {
	name: 'files',
	label: '附件',
	widget: 'Upload',
	valuePropName: 'fileList',
	getValueFromEvent: event => (Array.isArray(event) ? event : event?.fileList),
	widgetProps: { beforeUpload: () => false, children: '选择文件' }
}
```

独立 DataTable 的异步行操作及错误由业务处理；CrudPage 的自定义操作会处理互斥与错误，请返回完整 Promise。请求 `resolve/reject` 契约、取消与写成功刷新失败的边界集中见下方「请求与初始配置」与「返回状态与方法」。

### 独立字段组与密码生成

```tsx
import { Button, Form, Input, Switch } from 'antd'
import { FormFields } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

export default function GroupedForm() {
	return (
		<Form layout='vertical' initialValues={{ enabled: true }}>
			<h3>账号资料</h3>
			<FormFields
				fields={[
					{ name: 'name', label: '姓名', widget: Input },
					{ name: 'enabled', label: '启用', widget: Switch }
				]}
			/>
			<h3>登录设置</h3>
			<FormFields
				display='flex'
				fields={[
					{
						name: 'password',
						label: '密码',
						widget: 'PasswordInput',
						style: { width: 360 },
						widgetProps: { length: 12 },
						rules: [{ required: true, message: '请输入或生成密码' }]
					}
				]}
			/>
			<Button type='primary' htmlType='submit'>
				保存
			</Button>
		</Form>
	)
}
```

- `PasswordInput` 也可直接导入并放在 `Form.Item` 中；`onChange(value)` 返回字符串，支持受控 `value` 与非受控 `defaultValue`。
- `length` 默认 `8`，必须是至少为 `3` 的整数。生成结果包含字母、数字及 `!@#` 符号；最低长度只是组件校验边界，实际长度按业务安全策略设置，示例使用 `12`。
- 生成使用 Web Crypto `getRandomValues`，不使用 `Math.random`；安全随机源不可用时生成按钮禁用，手动输入仍可用。生成不会自动提交表单，禁用或只读时不能生成。
- `Password` 仍是原生 antd 密码框，不带生成按钮。示例提交结果不展示密码明文；真实密码请按业务安全要求处理。

### 查询与弹窗

- `SearchForm` 默认四列、filled 控件样式。Grid 超过 `columns - 1` 项时默认折叠；所有字段保持注册，超出项通过 `hidden` 隐藏且不占布局空间。高级条件的初始值、填写值、重置和校验始终有效；折叠字段校验失败会自动展开，调用方 `onFinishFailed` 仍会执行。
- `SearchForm` 与 `ModalForm` 同样支持 `display='flex'`；Flex 查询栏显示全部字段并自动换行，不显示展开/收起按钮。
- 搜索校验成功后调用 `onSearch(values)`；重置先执行 `resetFields()` 恢复初始值，再调用 `onReset()`，不会自动触发 `onSearch`。搜索、重置、展开/收起关闭两字按钮自动插空格，可访问名称就是「搜索」「重置」「展开」「收起」。
- `ModalForm.values` 仅在关闭→打开时初始化：先重置，再回填；打开期间 `values` 变化或普通重渲染不覆盖草稿。关闭时重置，无 `values` 的新建恢复 `initialValues`。切换记录请关闭重开或更换 React `key`；打开后的异步回填请用 `form.setFieldsValue`。默认不能点击遮罩关闭，可用 `name` 生成独立字段 id。
- Modal 确认按钮、表单提交按钮和外部 `form.submit()` 共用校验与 `onOk(values)` 保存入口。调用方负责保存、处理错误、设置 `confirmLoading` 和成功后关闭；失败应保留弹窗与草稿，组件不自动关闭或吞错。
- `ModalForm` 顶层属性传给 Modal（`fields`、`columns`、`layout`、`initialValues` 等表单快捷属性除外）；其余 Form 属性放进 `formProps`，如 `onValuesChange`、`onFinishFailed`、`preserve`、`requiredMark`、`labelCol`、`className`，避免与 Modal 同名属性混用。提交统一走 `onOk`，`formProps` 不接受 `onFinish`。

### 表格与操作栏

- `DataTable` 必须提供稳定 `rowKey`，业务列只能通过 `columns` 定义，不支持 `Table.Column` children；`size` 默认 `small`，可覆盖。
- 默认字段列的 `null`、`undefined`、空字符串显示 `--`，不将 `0`、`false`、空白字符串或空数组当作空值。`emptyPlaceholder` 可传自定义 ReactNode，传 `null` 关闭占位。
- 默认字段列设置 `ellipsis: true` 或 `ellipsis: { showTitle: false }` 后，字符串、数字溢出时显示 Tooltip，支持鼠标悬停和键盘聚焦，按 Escape 关闭；不溢出不显示。显式 `ellipsis: { showTitle: true }` 保留 antd 原生 `title`。需引入 `style.css`，建议配置列宽。
- 上述增强支持分组列、嵌套 `dataIndex`，只应用于有 `dataIndex` 且没有自定义 `render` 的叶子列；自定义 `render` 原样保留，空值与 Tooltip 由业务方处理。
- `showIndex` 默认 `false`；传入 `showIndex` 或 `showIndex={true}` 时，在业务列前显示居中的“序号”列。序号按 `(current - 1) * pageSize + 当前页行位置` 跨页连续编号，行位置从 `1` 开始；每页 10 条时第二页从 `11` 开始。支持受控、非受控分页，`pagination={false}` 时从 `1` 顺序编号；排序、筛选后按显示顺序重新编号，不改变记录或替代 `rowKey`。
- `indexFixed` 默认 `false`；与 `showIndex`、`scroll.x` 配合将序号固定在左侧，不自动开启序号列；可与固定选择列、右固定操作列共存，不影响跨页编号。
- `actions` 每项通过 `onClick(record)` 执行操作，`hidden(record)` / `disabled(record)` 控制显隐与禁用。
- `loading` 传布尔或 `loading(record)`。加载中按钮只显示转圈动画，隐藏原文字或图标，不触发 `onClick`。异步行操作的 loading 状态由调用方维护。
- `emptyAction` 在行内操作全部被 `hidden` 隐藏时渲染占位 ReactNode（如“无可用操作”），不传保持空白。
- 不传 `icon` 渲染文字按钮；传入任意图标 ReactNode 则渲染图标按钮，Tooltip 显示 `title`。图标按钮建议提供字符串 `title`，以生成可访问名称。
- `confirm: true` 启用二次确认，`confirmText` 可自定义提示，`confirmDescription` 写入确认框补充说明，`okText` 自定义确认按钮文案（默认「确认」）。`danger: true` 让操作按钮和确认按钮使用危险样式。操作按钮和确认按钮关闭两字自动插空格。确认框已打开时，进入 loading 会禁用确认按钮。
- `maxAction` 为正整数时平铺前 N 个可见操作，其余收进 Ellipsis 图标菜单，鼠标悬停即可展开；保留点击触发供键盘和触屏使用。菜单项保留 `icon`、`disabled`；loading 中的项禁用；`confirm` 项先弹确认框再执行；点击不触发行点击。
- `actionFixed` 将操作列固定在右侧，需要同时配置 `scroll.x`。
- `actionColumn` 覆盖自动操作列的 `title`、`width`、`fixed`、`align` 等列属性（`render` 由组件生成），优先级高于 `actionFixed`。
- `autoHeight` 默认关闭；开启后填满限定高度父容器的剩余空间（父容器使用纵向 flex，或给表格所在容器明确高度），表头和分页固定，数据区内部滚动。需引入 `style.css`；显式 `scroll.y` 优先，`virtual` 模式不启用自适应，仍需自行提供数值 `scroll.y`。

```tsx
import { DataTable } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

export default function AccountTable() {
	return (
		<div style={{ maxWidth: 480 }}>
			<DataTable
				rowKey='id'
				showIndex
				indexFixed
				emptyPlaceholder='--'
				columns={[
					{ title: '姓名', dataIndex: 'name', width: 160 },
					{ title: '邮箱', dataIndex: 'email', width: 300, ellipsis: true },
					{ title: '次数', dataIndex: 'count', width: 100 }
				]}
				dataSource={[
					{ id: 1, name: '示例用户一', email: null, count: 0 },
					{ id: 2, name: '示例用户二', email: 'long-email-for-tooltip@example.com', count: 1 }
				]}
				scroll={{ x: 624 }}
			/>
		</div>
	)
}
```

组件当前含部分固定中文文案，README 的英文简介不代表组件已支持完整英文界面。

## 配置式页面：CrudPage

业务页面只需导入 `CrudPage` 并传 `config`，无需连接查询、分页、loading 或弹窗状态；这些流程由组件内部的 `useCrud` 管理。独立 Hook 的 API 与组合示例仍然保留。

```tsx
import type { CrudPageConfig } from 'antd-crud-kit'
import { CrudPage } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'
// 业务方实现，请求签名与 useCrud 相同
import { listAccounts, createAccount, updateAccount, deleteAccount } from './services'

interface User {
	id: number
	name: string
	email: string
}
interface Filter {
	name: string
}
interface Values {
	name: string
	email: string
}

const config: CrudPageConfig<User, Filter, Values> = {
	title: '账号管理',
	entityName: '账号',
	rowKey: 'id',
	initialFilter: { name: '' },
	request: {
		list: listAccounts,
		create: createAccount,
		update: updateAccount,
		remove: deleteAccount
	},
	search: {
		display: 'flex',
		fields: [{ name: 'name', label: '姓名', widget: 'Input' }]
	},
	table: {
		showIndex: true,
		columns: [
			{ title: '姓名', dataIndex: 'name' },
			{ title: '邮箱', dataIndex: 'email' }
		]
	},
	form: {
		createValues: { name: '', email: '' },
		toValues: record => ({ name: record.name, email: record.email }),
		fields: [
			{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
			{
				name: 'email',
				label: '邮箱',
				widget: 'Input',
				rules: [
					{ required: true, message: '请输入邮箱' },
					{ type: 'email', message: '邮箱格式不正确' }
				]
			}
		]
	}
}

export default function AccountPage() {
	return <CrudPage config={config} />
}
```

### 配置边界

- 必传 `initialFilter`、稳定 `rowKey`、`request.list`、`table.columns`。默认首次查询、第 1 页、每页 10 条；`autoSearch`、`initialCurrent`、`initialPageSize` 与 Hook 一致，初始配置只在挂载时读取。
- `request` 沿用 Hook 的 `list/create/update/remove/removeMany/detail` 签名与错误语义。写入 resolve 表示成功，reject 表示失败；服务端数据需适配为 `{ data, total }`，最后一个参数均为 `AbortSignal`。
- `search` 沿用 SearchForm 的字段、布局及控件配置；不传则不显示查询栏。初始值由 `initialFilter` 统一管理，搜索与重置回第 1 页。
- `table` 沿用 DataTable 的列、滚动、序号和样式配置；列表数据、loading 与分页状态由组件管理。`table.pagination` 可配置 `showSizeChanger`、`showTotal` 等展示属性，不接外部页码或分页回调，也不支持 `pagination=false`。列内的客户端排序、筛选仅影响当前页，不自动转换为服务端查询条件。
- 配置 `create` 或 `update` 必须提供 `form`。`form.createValues` 为新建默认值；配置 `update` 必须提供 `form.toValues(record)`，显式映射编辑值。字段、校验、widgets、Grid/Flex、弹窗宽度沿用 ModalForm；保存成功关闭刷新，失败保留输入并在弹窗显示错误。
- 配置 `request.detail` 必须提供 `detail.render(value)`；响应类型可用第四个泛型 `Detail` 单独定义。详情弹窗与加载、错误、关闭取消由组件管理，`render` 只负责内容展示。
- 配置 `removeMany` 时默认显示行选择与批量删除；可用 `table.rowSelection={}` 自行启用选择，或传 `false` 关闭。选择只属于当前查询页，分页、查询、刷新清空选择。单条和批量删除始终有二次确认；批量接口的原子性仍由业务方保证。
- 列表错误显示「重试查询」，删除错误显示在页面，保存和详情错误显示在相应弹窗。写入已成功但刷新失败时只重试查询，避免重复写入。
- `config.autoHeight=true` 时填满限定高度父容器；需引入库 CSS。外层可传 `className`、`style`，普通页面默认按内容高度布局。

### 工具栏与行操作

所有工具栏项统一走 `toolbar`，行操作走 `actions`：不传时按接口能力生成默认项；显式传数组则完全按数组的顺序、文案和显隐配置渲染，传 `[]` 关闭。未配置业务接口的内置操作不会显示。

```tsx
// 配置内置操作，不需要自行连接 Hook 状态
const toolbar: CrudPageConfig<User, Filter, Values>['toolbar'] = [
	{ key: 'create', action: 'create', title: '新建账号', type: 'primary' },
	{ key: 'refresh', action: 'refresh', title: '刷新' },
	{ key: 'batch', action: 'removeSelected', title: '批量删除', danger: true }
]
const actions: CrudPageConfig<User, Filter, Values>['actions'] = [
	{ key: 'edit', action: 'edit', title: '编辑' },
	{ key: 'remove', action: 'remove', title: '删除', confirmText: record => `确认删除 ${record.name}？` }
]
```

- 内置工具栏 `action` 为 `create/refresh/removeSelected`；内置行操作为 `detail/edit/remove`，须提供稳定且不重复的 `key`。
- 自定义工具栏用 `onClick(crud)`，自定义行操作用 `onClick(record, crud)`，上下文即独立 Hook 的返回值，可读取 `selectedRows` 并按需 `await crud.refresh()`。自定义业务操作不自动刷新。
- 工具栏支持 `icon/type/danger`、`hidden(crud)`、`disabled(crud)`；行操作沿用 DataTable 的图标、确认与 `hidden(record)`、`disabled(record)`。
- 保存、删除和自定义操作期间禁用其他操作。自定义行操作的自动 loading 只显示在触发的按钮上，并与显式配置的 `loading` 合并；列表刷新后按稳定的 `rowKey` 匹配原行。自定义异步回调应返回完整 Promise，组件会处理忙碌状态和错误；自定义任务本身的取消与事务由业务方负责。
- 自定义行操作可配 `onError(cause)`：配置后错误交给该回调反馈（如 `message.error`），不再进入页面级 Alert；不传保持页面提示。回调内不要再抛错。
- 该封装不提供跨路由共享、权限系统或数据缓存；复杂布局继续使用独立 Hook，不需要绕过组件内部状态。

完整含详情与批量删除的配置见 [CrudPage Storybook 示例](src/CrudPage/CrudPage.stories.tsx)。这是一套基于当前 Hook 的配置接口，并非早期已删除 CrudPage API 的兼容恢复。

## 页面级能力：useCrud

`useCrud` 只管理当前页面状态，不是新的整体页面组件。UI 仍由现有组件组合；真实接口由业务方提供。下面以服务端分页、新建和编辑为例，完整删除、批量选择与详情接线见 [Storybook 示例](src/useCrud/useCrud.stories.tsx)。

```tsx
import { Alert, Button } from 'antd'
import { DataTable, ModalForm, SearchForm, useCrud } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'
// 由应用实现；不是库内置接口
import { listAccounts, createAccount, updateAccount } from './services'

interface User {
	id: number
	name: string
	email: string
}
interface Filter {
	name: string
}
interface Values {
	name: string
	email: string
}
const initialFilter: Filter = { name: '' }

export default function AccountPage() {
	const crud = useCrud<User, Filter, Values>({
		initialFilter,
		list: listAccounts,
		create: createAccount,
		update: updateAccount
	})
	const errorText = crud.error?.cause instanceof Error ? crud.error.cause.message : '请求失败，请重试'
	return (
		<>
			<SearchForm<Filter>
				name='account-search'
				initialValues={initialFilter}
				fields={[{ name: 'name', label: '姓名', widget: 'Input' }]}
				loading={crud.listLoading}
				onSearch={values => {
					void crud.search(values)
				}}
				onReset={() => {
					void crud.reset()
				}}
			/>
			<Button disabled={crud.saveLoading} onClick={() => crud.openCreate({ name: '', email: '' })}>
				新建账号
			</Button>
			<Button
				loading={crud.listLoading}
				onClick={() => {
					void crud.refresh()
				}}
			>
				刷新
			</Button>
			{crud.error?.operation === 'list' && <Alert type='error' title={errorText} />}
			<DataTable<User>
				rowKey='id'
				dataSource={crud.data}
				pagination={crud.pagination}
				loading={crud.listLoading}
				columns={[
					{ title: '姓名', dataIndex: 'name' },
					{ title: '邮箱', dataIndex: 'email' }
				]}
				actions={[
					{
						title: '编辑',
						disabled: () => crud.saveLoading,
						onClick: record => crud.openEdit(record, { name: record.name, email: record.email })
					}
				]}
			/>
			<ModalForm<Values>
				forceRender
				open={crud.editor !== null}
				values={crud.editor?.values}
				title={crud.editor?.mode === 'edit' ? '编辑账号' : '新建账号'}
				fields={[
					{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
					{
						name: 'email',
						label: '邮箱',
						widget: 'Input',
						rules: [
							{ required: true, message: '请输入邮箱' },
							{ type: 'email', message: '邮箱格式不正确' }
						]
					}
				]}
				confirmLoading={crud.saveLoading}
				onOk={async values => {
					await crud.submit(values)
				}}
				onCancel={crud.closeEditor}
			>
				{crud.error?.operation === 'save' && <Alert type='error' title={errorText} />}
			</ModalForm>
		</>
	)
}
```

### 请求与初始配置

泛型顺序为 `useCrud<RecordType, Filter, Values, Detail>`；后三项分别默认 `Record<string, unknown>`、`Partial<RecordType>`、`RecordType`。详情响应可以与表格记录类型不同。

| 配置                                 | 约定                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `initialFilter`                      | 必传；与 `SearchForm.initialValues` 一致，重置恢复挂载时的条件                                                                  |
| `autoSearch`                         | 默认 `true`，挂载时查询；传 `false` 后手动 `search` 或 `refresh`                                                                |
| `initialCurrent` / `initialPageSize` | 默认 `1` / `10`，必须为正安全整数；初始配置只在挂载时读取                                                                       |
| `list(query, signal)`                | 必传；`query` 为 `{ filter, current, pageSize }`，返回 `Promise<{ data: RecordType[], total: number }>`，`total` 为非负安全整数 |
| `create(values, signal)`             | 可选；新增接口                                                                                                                  |
| `update(values, record, signal)`     | 可选；更新接口，`record` 是打开编辑器时的原记录                                                                                 |
| `remove(record, signal)`             | 可选；单条删除接口                                                                                                              |
| `removeMany(records, signal)`        | 可选；显式批量接口，不会自动循环 `remove`                                                                                       |
| `detail(record, signal)`             | 可选；返回 `Promise<Detail>`                                                                                                    |

写入接口返回 `Promise<unknown>`：**resolve 表示成功，reject 表示失败**。业务响应中的 `success: false` 或 HTTP 非成功状态必须由适配层转为抛出错误。`fetch` 应传 `{ signal }` 并检查 `response.ok`，再将实际响应转换为 `{ data, total }`；不要假定 `fetch` 遇到 HTTP 错误会自动 reject。

库不内置成功提示；成功反馈由适配层在写入 resolve 后发出（如 `await api.create(values); message.success('已新建')`），或调用方按 `submit/remove` 返回的 `true` 自行提示。

客户端分页不需要额外开关：`list` 忽略分页参数返回全量数据，antd Table 会按 `current/pageSize` 自动切片：

```ts
const list = async (_query: unknown, signal: AbortSignal) => {
	const data = await fetchAllRecords(signal)
	return { data, total: data.length }
}
```

注意每次翻页仍会重新调用 `list`；数据量大时改用服务端分页。

### 返回状态与方法

| 成员                                                                           | 用途                                                                                                                         |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `data`、`query`、`pagination`、`listLoading`                                   | 直接连接表格；`pagination` 含 `current`、`pageSize`、`total`、`onChange`                                                     |
| `search(filter)`、`reset()`、`refresh()`、`setPage(current, pageSize)`         | 搜索与重置回第 1 页；刷新保留当前条件和页码；翻页继续当前查询                                                                |
| `editor`、`openCreate(values?)`、`openEdit(record, values)`、`closeEditor()`   | `editor` 为 `null` 或包含 `mode`、`values` 的编辑状态；编辑时显式映射表单值                                                  |
| `submit(values)`、`saveLoading`                                                | 根据 `editor.mode` 调新增或更新；成功关闭对应编辑器并刷新，失败保留草稿                                                      |
| `remove(record)`、`removeSelected()`、`deleteLoading`                          | 删除成功刷新；总数变少导致页码无效时，重新请求有效页                                                                         |
| `selectedRows`、`rowSelection`、`clearSelection()`                             | `rowSelection` 直接传给表格；选择只属于当前查询页，查询、分页、刷新清空选择                                                  |
| `detail`、`detailOpen`、`detailLoading`、`openDetail(record)`、`closeDetail()` | 连接 antd Modal 与任意详情展示组件；关闭取消未完成的详情请求                                                                 |
| `error`                                                                        | `null` 或 `{ operation: 'list' \| 'save' \| 'remove' \| 'detail', cause: unknown }`；保存最近的请求错误，UI 自行决定如何反馈 |

请求方法返回 `Promise<boolean>`，失败、取消、无编辑器、空选择或重复写入返回 `false`；请求失败存入 `error`，不向按钮回调抛出未处理的拒绝。非法分页参数会同步抛出 `RangeError`。保存和删除串行，不能重复并发提交。写入已成功但刷新失败时仍返回 `true`，此时 `error.operation` 为 `list`，应重试查询，不要重复写入。

### 使用边界

- 各 Hook 实例相互隔离，卸载后不保留状态；不提供跨页面缓存、权限系统或后端持久化。
- 查询条件只做浅拷贝，请将筛选参数和初始条件视为不可变值，不直接修改嵌套对象。
- 后来的查询或详情请求取代前一个请求；卸载取消全部请求。接口忽略 `AbortSignal` 时也不会接受过期结果，但 **abort 不代表后端写入已回滚**，真实业务仍需保证幂等与错误恢复。
- 单条、批量删除的确认 UI 由调用方提供。批量接口的原子性由业务服务保证；若部分成功，应用需明确反馈并协调刷新。
- 不配置某项接口就不要展示对应操作；调用未配置的操作会返回 `false` 并记录错误。
- 开发环境的 React StrictMode 可能发起并取消首次读取，业务读取接口应无副作用；Hook 不在挂载时自动写入。

## 组件示例与文档

在仓库根目录启动 Storybook：

```sh
pnpm install
pnpm storybook
```

打开 `http://localhost:6006`，按「表单」「表单控件」「表格」「页面」「Hooks」浏览示例与 Docs。SchemaForm 的 Basic 展示少量字段，Advanced 展示联动；ModalForm 聚焦新建、编辑、失败与重开。

CrudPage 与 useCrud 使用 [共享模拟服务工厂](src/examples/accountService.ts)，每次挂载独立实例，12 条种子数据、10 条分页、150ms 可取消延迟。模拟查询失败由按钮显式触发一次，首次查询正常；文档源码中的 `./services` 应由应用实现，不能将 mock 当作生产后端。

- [表单示例（含 Flex 与直接组件）](src/SchemaForm/SchemaForm.stories.tsx)
- [独立字段组示例](src/FormFields/FormFields.stories.tsx)
- [密码生成示例](src/form-controls/PasswordInput/PasswordInput.stories.tsx)
- [查询栏示例](src/SearchForm/SearchForm.stories.tsx)
- [弹窗示例](src/ModalForm/ModalForm.stories.tsx)
- [表格示例（含空值、Tooltip、固定序号与操作栏）](src/DataTable/DataTable.stories.tsx)
- [配置式页面示例（只传 config）](src/CrudPage/CrudPage.stories.tsx)
- [独立 Hook 组合示例（自由接线）](src/useCrud/useCrud.stories.tsx)

组件不内置真实业务请求或持久化逻辑；`CrudPage` 内置常规错误展示，独立 Hook 的错误 UI 由使用方接入。两者共用请求状态管理及写入成功后的刷新。

## 本地开发

仓库使用 pnpm `12.23.0`。本地 Node.js 版本遵循 `package.json` 的 `engines.node` 范围。

```sh
pnpm check             # lint、类型检查、测试与组件构建
pnpm dev               # 监听组件构建
pnpm build-storybook   # 生成 storybook-static 静态文档
```

### 本地联调（file: 依赖）

应用通过 `"antd-crud-kit": "file:../antd-crud-kit"` 本地消费本库时，先在库目录跑 `pnpm dev`（或 `pnpm build`）保证 `dist` 最新，再处理三个常见坑：

1. **浏览器双 React**（Invalid hook call）：应用与库各自解析了一份 React。应用 `vite.config.ts` 加：

```ts
export default defineConfig({
	resolve: { dedupe: ['react', 'react-dom'] }
})
```

2. **Vitest 双 React**：`resolve.dedupe` 对外部化依赖不生效，需要 alias 指向应用自己的副本，并把库 inline 进测试转换：

```ts
// vitest.config.ts（应用侧）
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	resolve: {
		alias: {
			react: fileURLToPath(new URL('./node_modules/react', import.meta.url)),
			'react-dom': fileURLToPath(new URL('./node_modules/react-dom', import.meta.url))
		}
	},
	test: { server: { deps: { inline: ['antd-crud-kit'] } } }
})
```

3. **旧预构建缓存**：换包管理器或重装依赖后，旧 dev server 的预构建缓存会失效报错；删除应用的 `node_modules/.vite` 并重启 dev server。库代码更新后若应用仍拿到旧产物，重新安装依赖再清缓存。

## 迁移说明（破坏性变更）

公开名称直接统一，不提供兼容别名；外部调用、类型、字段注册键及 CSS 选择器需要同步迁移。

| 旧名称                                             | 新名称                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| `PwdInput` / `PwdInputProps` / widget `'PwdInput'` | `PasswordInput` / `PasswordInputProps` / widget `'PasswordInput'` |
| `ItemGroup` / `ItemGroupProps`                     | `FormFields` / `FormFieldsProps`                                  |
| `ActionItem`                                       | `TableAction`                                                     |
| DataTable / CrudPage 自定义行操作 `method`         | `onClick`                                                         |
| `toolList` / `CrudToolItem`                        | `toolbar` / `CrudToolbarItem`                                     |
| `.crud-kit-pwd-input`                              | `.crud-kit-password-input`                                        |

`ModalForm.values` 不再跟随打开期间的属性变化自动回填。切换记录请重开或更换 `key`，异步回填用 `form.setFieldsValue`；重开会清除上一会话的可选字段。SearchForm 折叠条件现在始终参与搜索和校验。DataTable 只接受 `columns`，请将 `Table.Column` children 转成列配置。Storybook 的分组及 story 链接也已更新。

## 许可证

[MIT](LICENSE)
