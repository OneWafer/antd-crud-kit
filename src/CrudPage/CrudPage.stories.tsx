import type { Meta, StoryObj } from '@storybook/react-vite'
import { Descriptions } from 'antd'
import { useState } from 'react'
import type {
	AccountDetail as Detail,
	AccountFilter as Filter,
	Account as User,
	AccountValues as Values
} from '../examples/accountService'
import { createAccountService } from '../examples/accountService'
import type { CrudPageConfig } from '../index'
import { CrudPage } from '../index'

function makeConfig(): CrudPageConfig<User, Filter, Values, Detail> {
	const service = createAccountService()
	return {
		title: '账号管理',
		entityName: '账号',
		initialFilter: { name: '' },
		rowKey: 'id',
		autoHeight: true,
		request: service.request,
		search: {
			display: 'flex',
			fields: [{ name: 'name', label: '姓名', widget: 'Input', widgetProps: { placeholder: '按姓名查询' } }]
		},
		table: {
			showIndex: true,
			indexFixed: true,
			actionFixed: true,
			scroll: { x: 700 },
			columns: [
				{ title: '姓名', dataIndex: 'name', width: 180 },
				{ title: '邮箱', dataIndex: 'email', width: 260, ellipsis: true }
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
		},
		detail: {
			render: record => (
				<Descriptions
					column={1}
					items={[
						{ key: 'id', label: 'ID', children: record.id },
						{ key: 'name', label: '姓名', children: record.name },
						{ key: 'email', label: '邮箱', children: record.email },
						{ key: 'description', label: '说明', children: record.description }
					]}
				/>
			)
		},
		toolbar: [
			{ key: 'create', action: 'create', title: '新建账号', type: 'primary' },
			{ key: 'refresh', action: 'refresh', title: '刷新' },
			{ key: 'batch', action: 'removeSelected', title: '批量删除', danger: true },
			{
				key: 'fail',
				title: '模拟查询失败',
				onClick: async crud => {
					service.failNextQuery()
					await crud.refresh()
				}
			}
		]
	}
}

function AccountExample() {
	const [config] = useState(makeConfig)
	return (
		<div style={{ height: 'calc(100dvh - 80px)', minHeight: 480, maxWidth: 1100 }}>
			<CrudPage config={config} />
		</div>
	)
}

const meta = {
	title: '页面/CrudPage',
	component: CrudPage<User, Filter, Values, Detail>,
	argTypes: { config: { control: false } },
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'只导入 CrudPage 并传 config，即可配置查询、表格、新增编辑、删除、详情与工具栏。内部复用独立 useCrud；Hook 仍可单独导入。示例使用 12 条虚构内存数据，每页 10 条，重新加载后恢复。'
			}
		}
	}
} satisfies Meta<typeof CrudPage<User, Filter, Values, Detail>>
export default meta

type Story = StoryObj<typeof meta>
export const Basic: Story = {
	name: '配置式账号管理',
	// Docs 描述真实 API；运行实例在 AccountExample 挂载时另行创建。
	args: { config: makeConfig() },
	render: () => <AccountExample />,
	parameters: {
		docs: {
			description: {
				story:
					'运行示例的接口使用当前页面内存。下方源码展示真实业务 services 的接入方式；无需在页面中调用 Hook 或连接 loading、分页、弹窗状态。新增使用重复邮箱可以验证失败保留输入；模拟查询失败可验证错误重试。toolbar/actions 不传时按 request 能力生成默认项，传 [] 可关闭。'
			},
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Descriptions } from 'antd'
import type { CrudPageConfig } from 'antd-crud-kit'
import { CrudPage } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'
// 应用实现这些 services；请求签名与 useCrud 一致，最后一个参数为 AbortSignal
import { listAccounts, createAccount, updateAccount, deleteAccount, deleteAccounts, getAccount } from './services'

interface User { id: number; name: string; email: string }
interface Filter { name: string }
interface Values { name: string; email: string }

const config: CrudPageConfig<User, Filter, Values> = {
  title: '账号管理',
  entityName: '账号',
  rowKey: 'id',
  initialFilter: { name: '' },
  request: {
    list: listAccounts, // ({ filter, current, pageSize }, signal) => Promise<{ data: User[], total: number }>
    create: createAccount, // (values, signal) => Promise<unknown>
    update: updateAccount, // (values, record, signal) => Promise<unknown>
    remove: deleteAccount, // (record, signal) => Promise<unknown>
    removeMany: deleteAccounts, // (records, signal) => Promise<unknown>
    detail: getAccount // (record, signal) => Promise<User>
  },
  search: {
    display: 'flex',
    fields: [{ name: 'name', label: '姓名', widget: 'Input' }]
  },
  table: {
    showIndex: true,
    columns: [
      { title: '姓名', dataIndex: 'name', width: 180 },
      { title: '邮箱', dataIndex: 'email', width: 260, ellipsis: true }
    ]
  },
  form: {
    createValues: { name: '', email: '' },
    toValues: record => ({ name: record.name, email: record.email }),
    fields: [
      { name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
      { name: 'email', label: '邮箱', widget: 'Input', rules: [{ required: true, message: '请输入邮箱' }, { type: 'email', message: '邮箱格式不正确' }] }
    ]
  },
  detail: {
    render: record => <Descriptions column={1} items={[
      { key: 'name', label: '姓名', children: record.name },
      { key: 'email', label: '邮箱', children: record.email }
    ]} />
  },
  toolbar: [
    { key: 'create', action: 'create', title: '新建账号', type: 'primary' },
    { key: 'refresh', action: 'refresh', title: '刷新' },
    { key: 'batch', action: 'removeSelected', title: '批量删除', danger: true }
  ],
  actions: [
    { key: 'detail', action: 'detail', title: '详情' },
    { key: 'edit', action: 'edit', title: '编辑' },
    { key: 'remove', action: 'remove', title: '删除', confirmText: record => '确认删除 ' + record.name + '？' }
  ]
}

export default function AccountPage() {
  return <CrudPage config={config} />
}`
			}
		}
	}
}
