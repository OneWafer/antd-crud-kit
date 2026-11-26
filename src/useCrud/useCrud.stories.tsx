import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert, Button, Descriptions, Modal, Popconfirm, Space, Spin, Typography } from 'antd'
import { useState } from 'react'
import type {
	AccountDetail as Detail,
	AccountFilter as Filter,
	Account as User,
	AccountValues as Values
} from '../examples/accountService'
import { createAccountService } from '../examples/accountService'
import type { FormField, TableAction } from '../index'
import { DataTable, ModalForm, SearchForm, useCrud } from '../index'

const initialFilter: Filter = { name: '' }
const fields: FormField<Values>[] = [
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
const columns = [
	{ title: '姓名', dataIndex: 'name', width: 180 },
	{ title: '邮箱', dataIndex: 'email', width: 260, ellipsis: true }
]

function AccountExample() {
	const [service] = useState(createAccountService)
	const crud = useCrud<User, Filter, Values, Detail>({ initialFilter, ...service.request })
	const busy = crud.saveLoading || crud.deleteLoading
	const errorText = crud.error?.cause instanceof Error ? crud.error.cause.message : '请求失败，请重试'
	const actions: TableAction<User>[] = [
		{
			title: '详情',
			onClick: record => {
				void crud.openDetail(record)
			}
		},
		{
			title: '编辑',
			disabled: () => busy,
			onClick: record => crud.openEdit(record, { name: record.name, email: record.email })
		},
		{
			title: '删除',
			confirm: true,
			disabled: () => busy,
			onClick: record => {
				void crud.remove(record)
			}
		}
	]

	return (
		<div
			style={{
				height: 'calc(100dvh - 80px)',
				minHeight: 480,
				maxWidth: 1100,
				display: 'flex',
				flexDirection: 'column',
				gap: 16
			}}
		>
			<header>
				<Typography.Title level={3} style={{ margin: '0 0 8px' }}>
					账号管理
				</Typography.Title>
				<Typography.Paragraph style={{ margin: 0 }}>
					通过 useCrud 组合查询、表格与弹窗，不依赖 Umi 或外部状态库。以下为虚构的内存数据。
				</Typography.Paragraph>
			</header>
			<SearchForm<Filter>
				name='account-search'
				display='flex'
				initialValues={initialFilter}
				fields={[{ name: 'name', label: '姓名', widget: 'Input', widgetProps: { placeholder: '按姓名查询' } }]}
				loading={crud.listLoading}
				onSearch={values => {
					void crud.search(values)
				}}
				onReset={() => {
					void crud.reset()
				}}
			/>
			<div
				role='toolbar'
				aria-label='账号操作'
				style={{ display: 'flex', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}
			>
				<Space wrap>
					<Button type='primary' disabled={busy} onClick={() => crud.openCreate({ name: '', email: '' })}>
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
					<Popconfirm
						title={`确认删除选中的 ${crud.selectedRows.length} 个账号？`}
						okText='确认'
						cancelText='取消'
						onConfirm={async () => {
							await crud.removeSelected()
						}}
					>
						<Button danger disabled={busy || !crud.selectedRows.length} loading={crud.deleteLoading}>
							批量删除
						</Button>
					</Popconfirm>
				</Space>
				<Button
					onClick={() => {
						service.failNextQuery()
						void crud.refresh()
					}}
					disabled={crud.listLoading}
				>
					模拟查询失败
				</Button>
			</div>
			<Typography.Text>已选择 {crud.selectedRows.length} 项</Typography.Text>
			{crud.error && (crud.error.operation === 'list' || crud.error.operation === 'remove') && (
				<Alert
					type='error'
					showIcon
					title={errorText}
					action={
						<Button
							onClick={() => {
								void crud.refresh()
							}}
						>
							重试查询
						</Button>
					}
				/>
			)}
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={crud.data}
				pagination={crud.pagination}
				loading={crud.listLoading}
				rowSelection={crud.rowSelection}
				actions={actions}
				autoHeight
				showIndex
				indexFixed
				actionFixed
				scroll={{ x: 700 }}
			/>
			<ModalForm<Values>
				forceRender
				title={crud.editor?.mode === 'edit' ? '编辑账号' : '新建账号'}
				open={crud.editor !== null}
				values={crud.editor?.values}
				fields={fields}
				okText='保存'
				cancelText='取消'
				confirmLoading={crud.saveLoading}
				onOk={async values => {
					await crud.submit(values)
				}}
				onCancel={crud.closeEditor}
			>
				{crud.error?.operation === 'save' && <Alert type='error' showIcon title={errorText} />}
			</ModalForm>
			<Modal
				title='账号详情'
				open={crud.detailOpen}
				onCancel={crud.closeDetail}
				footer={<Button onClick={crud.closeDetail}>关闭</Button>}
			>
				{crud.detailLoading ? (
					<Spin aria-label='正在加载详情' />
				) : crud.error?.operation === 'detail' ? (
					<Alert type='error' showIcon title={errorText} />
				) : (
					crud.detail && (
						<Descriptions
							column={1}
							items={[
								{ key: 'id', label: 'ID', children: crud.detail.id },
								{ key: 'name', label: '姓名', children: crud.detail.name },
								{ key: 'email', label: '邮箱', children: crud.detail.email },
								{ key: 'description', label: '说明', children: crud.detail.description }
							]}
						/>
					)
				)}
			</Modal>
		</div>
	)
}

const meta = {
	title: 'Hooks/useCrud',
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'useCrud 是独立的本地状态 Hook，不是新的整体页面组件。示例用现有组件组合首次查询、查询重置、服务端分页、刷新、新增编辑、单条与批量删除、详情及错误重试。options：必传 initialFilter 和 list(query, signal)，可选 create/update/remove/removeMany/detail、autoSearch、initialCurrent、initialPageSize。返回 data/query/pagination、各类 loading、editor/detail/selectedRows/error，以及 search/reset/refresh/setPage、编辑、删除和详情方法。请求方法返回 Promise<boolean>；写入 resolve 为成功、reject 为失败，错误存入 error。每页 10 条，共 12 条种子数据。模拟接口仅修改当前页面的内存数据，重新加载后恢复。'
			}
		}
	}
} satisfies Meta
export default meta

type Story = StoryObj<typeof meta>
export const Basic: Story = {
	name: '独立状态的 CRUD 页面',
	render: () => <AccountExample />,
	parameters: {
		docs: {
			description: {
				story:
					'运行示例使用内存接口。下面的集成源码将请求交给业务 services；这些 services 由应用提供，list 返回 { data, total }，所有函数接收 AbortSignal。重复邮箱可在运行示例中演示保存失败，模拟查询失败按钮演示列表错误和重试。'
			},
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Alert, Button, Descriptions, Modal, Popconfirm, Space, Spin } from 'antd'
import type { FormField } from 'antd-crud-kit'
import { DataTable, ModalForm, SearchForm, useCrud } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'
// 应用提供业务 services；不是库内置接口
import { listAccounts, createAccount, updateAccount, deleteAccount, deleteAccounts, getAccount } from './services'

interface User { id: number; name: string; email: string }
interface Filter { name: string }
interface Values { name: string; email: string }
const initialFilter: Filter = { name: '' }
const fields: FormField<Values>[] = [
  { name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
  { name: 'email', label: '邮箱', widget: 'Input', rules: [{ required: true, message: '请输入邮箱' }, { type: 'email', message: '邮箱格式不正确' }] }
]

export default function AccountPage() {
  const crud = useCrud<User, Filter, Values>({
    initialFilter,
    list: listAccounts, // (query, signal) => Promise<{ data: User[], total: number }>
    create: createAccount, // (values, signal) => Promise<unknown>
    update: updateAccount, // (values, record, signal) => Promise<unknown>
    remove: deleteAccount, // (record, signal) => Promise<unknown>
    removeMany: deleteAccounts, // (records, signal) => Promise<unknown>
    detail: getAccount // (record, signal) => Promise<User>
  })
  const busy = crud.saveLoading || crud.deleteLoading
  const error = crud.error?.cause instanceof Error ? crud.error.cause.message : '请求失败，请重试'
  return (
    <>
      <SearchForm<Filter> name='account-search' initialValues={initialFilter} fields={[{ name: 'name', label: '姓名', widget: 'Input' }]}
        loading={crud.listLoading} onSearch={values => { void crud.search(values) }} onReset={() => { void crud.reset() }} />
      <Space wrap>
        <Button disabled={busy} onClick={() => crud.openCreate({ name: '', email: '' })}>新建账号</Button>
        <Button loading={crud.listLoading} onClick={() => { void crud.refresh() }}>刷新</Button>
        <Popconfirm title='确认删除选中的账号？' okText='确认' cancelText='取消' onConfirm={async () => { await crud.removeSelected() }}>
          <Button danger disabled={busy || !crud.selectedRows.length} loading={crud.deleteLoading}>批量删除</Button>
        </Popconfirm>
      </Space>
      {crud.error && (crud.error.operation === 'list' || crud.error.operation === 'remove') && <Alert type='error' title={error} />}
      <DataTable<User> rowKey='id' dataSource={crud.data} pagination={crud.pagination} loading={crud.listLoading}
        rowSelection={crud.rowSelection} showIndex columns={[
          { title: '姓名', dataIndex: 'name' }, { title: '邮箱', dataIndex: 'email', ellipsis: true }
        ]} actions={[
          { title: '详情', onClick: record => { void crud.openDetail(record) } },
          { title: '编辑', disabled: () => busy, onClick: record => crud.openEdit(record, { name: record.name, email: record.email }) },
          { title: '删除', confirm: true, disabled: () => busy, onClick: record => { void crud.remove(record) } }
        ]} />
      <ModalForm<Values> forceRender
        title={crud.editor?.mode === 'edit' ? '编辑账号' : '新建账号'} open={crud.editor !== null} values={crud.editor?.values}
        fields={fields} okText='保存' cancelText='取消' confirmLoading={crud.saveLoading}
        onOk={async values => { await crud.submit(values) }} onCancel={crud.closeEditor}>
        {crud.error?.operation === 'save' && <Alert type='error' title={error} />}
      </ModalForm>
      <Modal title='账号详情' open={crud.detailOpen} onCancel={crud.closeDetail} footer={<Button onClick={crud.closeDetail}>关闭</Button>}>
        {crud.detailLoading ? <Spin /> : crud.error?.operation === 'detail' ? <Alert type='error' title={error} /> : crud.detail && (
          <Descriptions column={1} items={[
            { key: 'name', label: '姓名', children: crud.detail.name },
            { key: 'email', label: '邮箱', children: crud.detail.email }
          ]} />
        )}
      </Modal>
    </>
  )
}`
			}
		}
	}
}
