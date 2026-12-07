import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import type { TableAction } from './index'
import { DataTable } from './index'

interface User {
	id: number
	name: string
	email: string | null
	remark?: string | null
	count?: number
}

// 自定义图标：icon 接任意 ReactNode，不绑定 antd 图标体系
const StopIcon = (
	<svg
		viewBox='0 0 16 16'
		width='1em'
		height='1em'
		fill='none'
		stroke='currentColor'
		strokeWidth='1.5'
		aria-hidden='true'
	>
		<circle cx='8' cy='8' r='6.25' />
		<path d='M3.6 3.6l8.8 8.8' />
	</svg>
)

const meta = {
	title: '表格/DataTable',
	component: DataTable<User>,
	parameters: {
		docs: {
			description: {
				component:
					'透传 antd Table 属性，必须提供稳定 rowKey；size 默认 small 可覆盖。默认字段列空值显示 --，ellipsis 列溢出时显示 Tooltip；showIndex 显示跨页连续序号，indexFixed 将序号固定左侧。actions 支持确认/禁用/隐藏/加载/危险样式/右固定，确认可带说明与自定义确认文案；maxAction 将超出的操作收进 Ellipsis 图标菜单，悬停即可展开，actionColumn 覆盖操作列标题与宽度。使用时引入 antd-crud-kit/style.css。示例数据为虚构数据。'
			}
		}
	}
} satisfies Meta<typeof DataTable<User>>

export default meta

type Story = StoryObj<typeof meta>

export const Basic: Story = {
	name: '基础表格',
	args: {
		rowKey: 'id',
		columns: [
			{ title: '姓名', dataIndex: 'name' },
			{ title: '邮箱', dataIndex: 'email' }
		],
		dataSource: [
			{ id: 1, name: '示例用户一', email: 'user1@example.com' },
			{ id: 2, name: '示例用户二', email: 'user2@example.com' }
		]
	}
}

export const AutoHeight: Story = {
	name: '自适应高度',
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				story:
					'autoHeight 填满限定高度容器的剩余空间，表头和分页固定，数据区内部滚动；显式 scroll.y 优先，virtual 模式需自行提供数值 scroll.y。'
			}
		}
	},
	args: {
		...Basic.args,
		rowKey: 'id',
		autoHeight: true,
		dataSource: Array.from({ length: 12 }, (_, index) => ({
			id: index + 1,
			name: `示例用户${index + 1}`,
			email: `user${index + 1}@example.com`
		})),
		pagination: { pageSize: 10 }
	},
	render: args => (
		<div style={{ height: 'calc(100dvh - 48px)', minHeight: 240, display: 'flex', flexDirection: 'column' }}>
			<DataTable<User> {...args} />
		</div>
	)
}

export const WithIndex: Story = {
	...AutoHeight,
	name: '带序号',
	args: { ...AutoHeight.args, showIndex: true },
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				story:
					'showIndex 开启序号列，默认关闭。序号按页码和每页条数跨页连续编号：每页 10 条时，第一页为 1–10，第二页为 11–12。排序、筛选后按显示顺序重新编号，不作为 rowKey。'
			}
		}
	}
}

export const CellDisplay: Story = {
	name: '空值、Tooltip 与固定序号',
	parameters: {
		docs: {
			description: {
				story:
					'默认 null、undefined、空字符串显示 --，0 正常显示；可用 emptyPlaceholder 自定义或传 null 关闭。ellipsis 列仅在文本溢出时显示 Tooltip，支持悬停与键盘聚焦、Escape 关闭。自定义 render 不增强；ellipsis={showTitle:true} 保留原生 title。横向滚动时 indexFixed 固定左侧序号，第二页从 11 开始。'
			},
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { DataTable } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface User {
  id: number
  name: string
  email: string | null
  remark?: string | null
  count?: number
}

const dataSource: User[] = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: \`示例用户\${index + 1}\`,
  email: index === 0 ? null : index === 1 ? '' : \`user\${index + 1}.long-email-for-tooltip@example.com\`,
  remark: index === 0 ? undefined : index === 1 ? null : index === 2 ? '' : '这是一段较长的备注，用于演示文本省略。悬停或键盘聚焦后可查看完整内容。',
  count: index
}))

export default function CellDisplayTable() {
  return (
    <div style={{ maxWidth: 680 }}>
      <DataTable<User>
        rowKey='id'
        showIndex
        indexFixed
        columns={[
          { title: '姓名', dataIndex: 'name', width: 140, ellipsis: true },
          { title: '邮箱', dataIndex: 'email', width: 260, ellipsis: true },
          { title: '备注', dataIndex: 'remark', width: 320, ellipsis: { showTitle: false } },
          { title: '次数', dataIndex: 'count', width: 100 }
        ]}
        dataSource={dataSource}
        pagination={{ pageSize: 10 }}
        scroll={{ x: 884 }}
      />
    </div>
  )
}`
			}
		}
	},
	args: {
		rowKey: 'id',
		showIndex: true,
		indexFixed: true,
		columns: [
			{ title: '姓名', dataIndex: 'name', width: 140, ellipsis: true },
			{ title: '邮箱', dataIndex: 'email', width: 260, ellipsis: true },
			{ title: '备注', dataIndex: 'remark', width: 320, ellipsis: { showTitle: false } },
			{ title: '次数', dataIndex: 'count', width: 100 }
		],
		dataSource: Array.from({ length: 12 }, (_, index) => ({
			id: index + 1,
			name: `示例用户${index + 1}`,
			email: index === 0 ? null : index === 1 ? '' : `user${index + 1}.long-email-for-tooltip@example.com`,
			remark:
				index === 0
					? undefined
					: index === 1
						? null
						: index === 2
							? ''
							: '这是一段较长的备注，用于演示文本省略。悬停或键盘聚焦后可查看完整内容。',
			count: index
		})),
		pagination: { pageSize: 10 },
		scroll: { x: 884 }
	},
	render: args => (
		<div style={{ maxWidth: 680 }}>
			<DataTable<User> {...args} />
		</div>
	)
}

export const WithActions: Story = {
	name: '带操作栏',
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { useState } from 'react'
import type { TableAction } from 'antd-crud-kit'
import { DataTable } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface User {
  id: number
  name: string
  email: string
}

const columns = [
  { title: '姓名', dataIndex: 'name' },
  { title: '邮箱', dataIndex: 'email' }
]
const dataSource = [
  { id: 1, name: '示例用户一', email: 'user1@example.com' },
  { id: 2, name: '示例用户二', email: 'user2@example.com' }
]

// 自定义图标：icon 接任意 ReactNode，不绑定 antd 图标体系
const StopIcon = (
  <svg viewBox='0 0 16 16' width='1em' height='1em' fill='none' stroke='currentColor' strokeWidth='1.5' aria-hidden='true'>
    <circle cx='8' cy='8' r='6.25' />
    <path d='M3.6 3.6l8.8 8.8' />
  </svg>
)

export default function ActionTable() {
  const [log, setLog] = useState<string>()
  const actions: TableAction<User>[] = [
    { title: '编辑', icon: <EditOutlined />, onClick: record => setLog(\`编辑：\${record.name}\`) },
    { title: '删除', icon: <DeleteOutlined />, confirm: true, onClick: record => setLog(\`删除：\${record.name}\`) },
    { title: '停用', icon: StopIcon, disabled: record => record.id === 2, onClick: record => setLog(\`停用：\${record.name}\`) }
  ]

  return (
    <>
      <DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} actions={actions} actionFixed scroll={{ x: 'max-content' }} />
      {log && (
        <section aria-label='操作记录'>
          <pre>{log}</pre>
        </section>
      )}
    </>
  )
}`
			}
		}
	},
	args: {
		rowKey: 'id',
		columns: [
			{ title: '姓名', dataIndex: 'name' },
			{ title: '邮箱', dataIndex: 'email' }
		],
		dataSource: [
			{ id: 1, name: '示例用户一', email: 'user1@example.com' },
			{ id: 2, name: '示例用户二', email: 'user2@example.com' }
		],
		actionFixed: true,
		scroll: { x: 'max-content' }
	},
	render: args => {
		const [log, setLog] = useState<string>()
		const actions: TableAction<User>[] = [
			{ title: '编辑', icon: <EditOutlined />, onClick: record => setLog(`编辑：${record.name}`) },
			{ title: '删除', icon: <DeleteOutlined />, confirm: true, onClick: record => setLog(`删除：${record.name}`) },
			{
				title: '停用',
				icon: StopIcon,
				disabled: record => record.id === 2,
				onClick: record => setLog(`停用：${record.name}`)
			}
		]

		return (
			<>
				<DataTable<User> {...args} actions={actions} />
				{log && (
					<section aria-label='操作记录'>
						<pre>{log}</pre>
					</section>
				)}
			</>
		)
	}
}

export const MoreActions: Story = {
	name: '操作折叠与操作列配置',
	parameters: {
		docs: {
			description: {
				story:
					'maxAction={2} 平铺前两个可见操作，其余通过 Ellipsis 图标悬停展开，无需点击；使用通用名称“操作一/二/三”，第二行“操作二”禁用，“操作三”需二次确认，点击不触发行点击。actionColumn 覆盖操作列标题与宽度。'
			},
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { useState } from 'react'
import type { TableAction } from 'antd-crud-kit'
import { DataTable } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface User {
  id: number
  name: string
  email: string
}

const columns = [
  { title: '姓名', dataIndex: 'name' },
  { title: '邮箱', dataIndex: 'email' }
]
const dataSource = [
  { id: 1, name: '示例用户一', email: 'user1@example.com' },
  { id: 2, name: '示例用户二', email: 'user2@example.com' }
]

export default function MoreActionTable() {
  const [log, setLog] = useState<string>()
  const actions: TableAction<User>[] = [
    { title: '编辑', onClick: record => setLog(\`编辑：\${record.name}\`) },
    { title: '详情', onClick: record => setLog(\`详情：\${record.name}\`) },
    { title: '操作一', onClick: record => setLog(\`操作一：\${record.name}\`) },
    { title: '操作二', disabled: record => record.id === 2, onClick: record => setLog(\`操作二：\${record.name}\`) },
    { title: '操作三', confirm: true, onClick: record => setLog(\`操作三：\${record.name}\`) }
  ]

  return (
    <>
      <DataTable<User>
        rowKey='id'
        columns={columns}
        dataSource={dataSource}
        actions={actions}
        maxAction={2}
        actionColumn={{ title: '管理', width: 200 }}
      />
      {log && (
        <section aria-label='操作记录'>
          <pre>{log}</pre>
        </section>
      )}
    </>
  )
}`
			}
		}
	},
	args: { ...Basic.args, rowKey: 'id', maxAction: 2, actionColumn: { title: '管理', width: 200 } },
	render: args => {
		const [log, setLog] = useState<string>()
		const actions: TableAction<User>[] = [
			{ title: '编辑', onClick: record => setLog(`编辑：${record.name}`) },
			{ title: '详情', onClick: record => setLog(`详情：${record.name}`) },
			{ title: '操作一', onClick: record => setLog(`操作一：${record.name}`) },
			{ title: '操作二', disabled: record => record.id === 2, onClick: record => setLog(`操作二：${record.name}`) },
			{ title: '操作三', confirm: true, onClick: record => setLog(`操作三：${record.name}`) }
		]
		return (
			<>
				<DataTable<User> {...args} actions={actions} />
				{log && (
					<section aria-label='操作记录'>
						<pre>{log}</pre>
					</section>
				)}
			</>
		)
	}
}

export const ActionLoading: Story = {
	name: '行操作加载状态',
	args: { ...Basic.args, rowKey: 'id', pagination: false },
	parameters: {
		docs: {
			description: {
				story: '点击「执行操作」模拟 1.5 秒异步任务。用 loading(record) 按行判断加载状态，其他行仍可操作。'
			}
		}
	},
	render: args => {
		const [loadingIds, setLoadingIds] = useState<number[]>([])
		const actions: TableAction<User>[] = [
			{
				title: '执行操作',
				loading: record => loadingIds.includes(record.id),
				onClick: ({ id }) => {
					setLoadingIds(ids => [...ids, id])
					setTimeout(() => setLoadingIds(ids => ids.filter(loadingId => loadingId !== id)), 1500)
				}
			}
		]
		return <DataTable<User> {...args} actions={actions} />
	}
}
