import { Alert, Button, Modal, Popconfirm, Space, Spin, Typography } from 'antd'
import type { Key } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import type { TableAction } from '../DataTable'
import { DataTable } from '../DataTable'
import type { WidgetRegistry } from '../FormFields'
import { ModalForm } from '../ModalForm'
import { SearchForm } from '../SearchForm'
import type { CrudError } from '../useCrud'
import { useCrud } from '../useCrud'
import type { CrudPageAction, CrudPageProps, CrudToolbarItem } from './types'

export type { CrudPageAction, CrudPageConfig, CrudPageContext, CrudPageProps, CrudToolbarItem } from './types'

const errorText = (cause: unknown) => (cause instanceof Error ? cause.message : '请求失败，请重试')

export function CrudPage<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType,
	Custom extends WidgetRegistry = Record<never, never>
>({ config, className, style }: CrudPageProps<RecordType, Filter, Values, Detail, Custom>) {
	if ((config.request.create || config.request.update) && !config.form)
		throw new TypeError('配置 create 或 update 时必须提供 form')
	if (config.request.update && !config.form?.toValues) throw new TypeError('配置 update 时必须提供 form.toValues')
	if (config.request.detail && !config.detail) throw new TypeError('配置 detail 请求时必须提供 detail.render')

	const crud = useCrud<RecordType, Filter, Values, Detail>({
		...config.request,
		initialFilter: config.initialFilter,
		autoSearch: config.autoSearch,
		initialCurrent: config.initialCurrent,
		initialPageSize: config.initialPageSize
	})
	const id = useId()
	const [customLoading, setCustomLoading] = useState<{ key: string; rowKey?: Key } | null>(null)
	const [customError, setCustomError] = useState<{ cause: unknown } | null>(null)
	const [dismissedError, setDismissedError] = useState<CrudError | null>(null)
	const customRunning = useRef(false)
	const mounted = useRef(false)
	useEffect(() => {
		mounted.current = true
		return () => {
			mounted.current = false
		}
	}, [])
	const busy = crud.saveLoading || crud.deleteLoading || customLoading !== null
	const error = crud.error === dismissedError ? null : crud.error
	const entity = config.entityName ?? '记录'
	const { rowKey } = config
	const getRowKey =
		typeof rowKey === 'function' ? rowKey : (record: RecordType) => record[rowKey as keyof RecordType] as Key
	const { pagination, rowSelection, ...table } = config.table
	const selectionEnabled = rowSelection !== false && (rowSelection !== undefined || !!config.request.removeMany)
	const { createValues, toValues, ...form } = config.form ?? {}
	const { render: renderDetail, ...detailSettings } = config.detail ?? {}

	const runCustom = async (
		key: string,
		operation: () => void | Promise<void>,
		onError?: (cause: unknown) => void,
		rowKey?: Key
	) => {
		if (busy || customRunning.current || !mounted.current) return
		customRunning.current = true
		setCustomLoading({ key, rowKey })
		setCustomError(null)
		try {
			await operation()
		} catch (cause) {
			if (!mounted.current) return
			if (onError) onError(cause)
			else setCustomError({ cause })
		} finally {
			customRunning.current = false
			if (mounted.current) setCustomLoading(null)
		}
	}
	const dismissPreviousError = () => {
		setDismissedError(crud.error)
		setCustomError(null)
	}
	const create = () => {
		dismissPreviousError()
		crud.openCreate(createValues)
	}
	const edit = (record: RecordType) => {
		try {
			dismissPreviousError()
			if (toValues) crud.openEdit(record, toValues(record))
		} catch (cause) {
			setCustomError({ cause })
		}
	}
	const closeEditor = () => {
		dismissPreviousError()
		crud.closeEditor()
	}

	const defaultTools: CrudToolbarItem<RecordType, Filter, Values, Detail>[] = [
		{ key: 'create', action: 'create', title: `新建${entity}`, type: 'primary' },
		{ key: 'refresh', action: 'refresh', title: '刷新' },
		{ key: 'removeSelected', action: 'removeSelected', title: '批量删除', danger: true }
	]
	const tools = (config.toolbar ?? defaultTools).filter(item => {
		if (item.hidden?.(crud)) return false
		if ('action' in item) {
			if (item.action === 'create') return !!config.request.create
			if (item.action === 'removeSelected') return !!config.request.removeMany && selectionEnabled
		}
		return true
	})
	const defaultActions: CrudPageAction<RecordType, Filter, Values, Detail>[] = [
		{ key: 'detail', action: 'detail', title: '详情' },
		{ key: 'edit', action: 'edit', title: '编辑' },
		{ key: 'remove', action: 'remove', title: '删除' }
	]
	const actions: TableAction<RecordType>[] = (config.actions ?? defaultActions)
		.filter(item => !('action' in item) || !!config.request[item.action === 'edit' ? 'update' : item.action])
		.map(item => ({
			...item,
			confirm: ('action' in item && item.action === 'remove') || item.confirm,
			disabled: record => busy || !!item.disabled?.(record),
			loading: record =>
				!!(typeof item.loading === 'function' ? item.loading(record) : item.loading) ||
				(!('action' in item) &&
					customLoading?.key === `row:${item.key}` &&
					customLoading.rowKey != null &&
					customLoading.rowKey === getRowKey(record)),
			onClick: record => {
				if (busy || customRunning.current) return
				if (!('action' in item)) {
					void runCustom(`row:${item.key}`, () => item.onClick(record, crud), item.onError, getRowKey(record))
				} else if (item.action === 'edit') {
					edit(record)
				} else if (item.action === 'detail') {
					void crud.openDetail(record)
				} else {
					void crud.remove(record)
				}
			}
		}))

	return (
		<div
			className={`crud-kit-page${config.autoHeight ? ' crud-kit-page-auto-height' : ''}${className ? ` ${className}` : ''}`}
			style={style}
		>
			{config.title && (
				<Typography.Title level={3} style={{ margin: 0 }}>
					{config.title}
				</Typography.Title>
			)}
			{config.search && (
				<SearchForm<Filter, Custom>
					{...config.search}
					name={config.search.name ?? `${id}-search`}
					initialValues={config.initialFilter}
					loading={crud.listLoading}
					onSearch={values => {
						void crud.search(values)
					}}
					onReset={() => {
						void crud.reset()
					}}
				/>
			)}
			{tools.length > 0 && (
				<div role='toolbar' aria-label='页面操作' className='crud-kit-page-toolbar'>
					<Space wrap>
						{tools.map(item => {
							const { key, title, disabled, icon, type, danger } = item
							const action = 'action' in item ? item.action : undefined
							const loading =
								action === 'refresh'
									? crud.listLoading
									: action === 'removeSelected'
										? crud.deleteLoading
										: customLoading?.key === `tool:${key}`
							const button = (
								<Button
									key={key}
									icon={icon}
									type={type}
									danger={danger}
									disabled={busy || !!disabled?.(crud) || (action === 'removeSelected' && !crud.selectedRows.length)}
									loading={loading}
									onClick={() => {
										if (busy || customRunning.current) return
										if (!('action' in item)) void runCustom(`tool:${key}`, () => item.onClick(crud))
										else if (action === 'create') create()
										else if (action === 'refresh') void crud.refresh()
									}}
								>
									{title}
								</Button>
							)
							return action === 'removeSelected' ? (
								<Popconfirm
									key={key}
									title={`确认删除选中的 ${crud.selectedRows.length} 项？`}
									okText='确认'
									cancelText='取消'
									onConfirm={async () => {
										if (!busy) await crud.removeSelected()
									}}
								>
									{button}
								</Popconfirm>
							) : (
								<span key={key}>{button}</span>
							)
						})}
					</Space>
				</div>
			)}
			{selectionEnabled && <Typography.Text>已选择 {crud.selectedRows.length} 项</Typography.Text>}
			{customError && <Alert type='error' showIcon title={errorText(customError.cause)} />}
			{error && error.operation !== 'save' && error.operation !== 'detail' && (
				<Alert
					type='error'
					showIcon
					title={errorText(error.cause)}
					action={
						error.operation === 'list' && (
							<Button
								onClick={() => {
									void crud.refresh()
								}}
							>
								重试查询
							</Button>
						)
					}
				/>
			)}
			<DataTable<RecordType>
				{...table}
				rowKey={rowKey}
				autoHeight={config.autoHeight}
				dataSource={crud.data}
				loading={crud.listLoading}
				pagination={{ ...pagination, ...crud.pagination }}
				rowSelection={
					selectionEnabled
						? { ...(rowSelection || {}), ...crud.rowSelection, preserveSelectedRowKeys: false }
						: undefined
				}
				actions={actions}
			/>
			{config.form && (
				<ModalForm<Values, Custom>
					{...form}
					name={`${id}-editor`}
					forceRender
					title={crud.editor?.mode === 'edit' ? `编辑${entity}` : `新建${entity}`}
					open={crud.editor !== null}
					values={crud.editor?.values}
					confirmLoading={crud.saveLoading}
					okText={form.okText ?? '保存'}
					cancelText={form.cancelText ?? '取消'}
					onOk={async values => {
						await crud.submit(values)
					}}
					onCancel={closeEditor}
				>
					{form.children}
					{error?.operation === 'save' && <Alert type='error' showIcon title={errorText(error.cause)} />}
				</ModalForm>
			)}
			{config.detail && (
				<Modal
					{...detailSettings}
					title={config.detail.title ?? `${entity}详情`}
					open={crud.detailOpen}
					onCancel={crud.closeDetail}
					footer={<Button onClick={crud.closeDetail}>关闭</Button>}
				>
					{crud.detailLoading ? (
						<Spin aria-label='正在加载详情' />
					) : error?.operation === 'detail' ? (
						<Alert type='error' showIcon title={errorText(error.cause)} />
					) : (
						crud.detail !== undefined && renderDetail?.(crud.detail)
					)}
				</Modal>
			)}
		</div>
	)
}
