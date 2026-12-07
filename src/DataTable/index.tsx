import { EllipsisOutlined } from '@ant-design/icons'
import type { MenuProps, TableColumnsType, TableColumnType } from 'antd'
import { Button, Dropdown, Modal, Popconfirm, Space, Table, Tooltip, theme } from 'antd'
import type { FocusEvent, MouseEvent, ReactNode } from 'react'
import { useState } from 'react'
import type { DataTableProps, TableAction } from './types'

export type { DataTableProps, TableAction } from './types'

function EllipsisText({ children }: { children: string | number }) {
	const [overflow, setOverflow] = useState(false)
	const [open, setOpen] = useState(false)
	const measure = (event: MouseEvent<HTMLSpanElement> | FocusEvent<HTMLSpanElement>) => {
		const target = event.currentTarget
		setOverflow(target.scrollWidth > target.clientWidth)
	}
	return (
		<Tooltip
			title={String(children)}
			open={overflow && open}
			onOpenChange={setOpen}
			placement='topLeft'
			trigger={['hover', 'focus']}
		>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: 省略文本响应 Escape 关闭 Tooltip，不伪装成按钮 */}
			<span
				className='crud-kit-table-ellipsis'
				// biome-ignore lint/a11y/noNoninteractiveTabindex: 键盘用户聚焦省略文本读取完整 Tooltip
				tabIndex={0}
				onMouseEnter={measure}
				onFocus={measure}
				onKeyDown={event => {
					if (event.key === 'Escape') setOpen(false)
				}}
			>
				{children}
			</span>
		</Tooltip>
	)
}

function mapColumns<RecordType extends object>(
	columns: TableColumnsType<RecordType> | undefined,
	emptyPlaceholder: ReactNode
): TableColumnsType<RecordType> | undefined {
	return columns?.map(column => {
		if ('children' in column) return { ...column, children: mapColumns(column.children, emptyPlaceholder) ?? [] }
		// 自定义 render 完整保留，包括 RenderedCell 的 children、rowSpan 与 colSpan
		if (column.render || column.dataIndex === undefined) return column
		const { ellipsis } = column
		const tooltip = ellipsis && !(typeof ellipsis === 'object' && ellipsis.showTitle === true)
		return {
			...column,
			ellipsis: tooltip ? { ...(typeof ellipsis === 'object' ? ellipsis : {}), showTitle: false } : ellipsis,
			render: (value: ReactNode) => {
				if (value === null || value === undefined || value === '') return emptyPlaceholder
				return tooltip && (typeof value === 'string' || typeof value === 'number') ? (
					<EllipsisText>{value}</EllipsisText>
				) : (
					value
				)
			}
		}
	})
}

function resolve<RecordType>(value: ReactNode | ((record: RecordType) => ReactNode) | undefined, record: RecordType) {
	return typeof value === 'function' ? value(record) : value
}

function isLoading<RecordType>(action: TableAction<RecordType>, record: RecordType) {
	return typeof action.loading === 'function' ? action.loading(record) : action.loading
}

function confirmTitle<RecordType>(action: TableAction<RecordType>, record: RecordType, title: ReactNode) {
	return resolve(action.confirmText, record) ?? (typeof title === 'string' ? `确认${title}？` : '确认执行此操作？')
}

type ModalApi = ReturnType<typeof Modal.useModal>[0]

function ActionCell<RecordType extends object>({
	record,
	actions,
	maxAction,
	emptyAction,
	modal
}: {
	record: RecordType
	actions: TableAction<RecordType>[]
	maxAction?: number
	emptyAction?: ReactNode
	modal: ModalApi
}) {
	const { token } = theme.useToken()
	const visible = actions.filter(action => !action.hidden?.(record))
	if (!visible.length && emptyAction != null) return emptyAction
	const showList = maxAction ? visible.slice(0, maxAction) : visible
	const moreList = maxAction ? visible.slice(maxAction) : []
	const moreItems: MenuProps['items'] = moreList.map((action, index) => {
		const title = resolve(action.title, record)
		return {
			key: String(index),
			label: title,
			icon: action.icon,
			danger: action.danger,
			disabled: action.disabled?.(record) || isLoading(action, record),
			onClick: ({ domEvent }) => {
				// 菜单渲染在 portal 中，React 事件仍会冒泡到行点击
				domEvent.stopPropagation()
				if (!action.confirm) {
					action.onClick(record)
					return
				}
				// shortcut: 确认框按点击时的 loading 状态放行，打开后再进入 loading 不会禁用确认；需要时改为受控确认框
				modal.confirm({
					title: confirmTitle(action, record, title),
					content: resolve(action.confirmDescription, record),
					okText: resolve(action.okText, record) ?? '确认',
					okButtonProps: {
						autoInsertSpace: false,
						...(action.danger ? { danger: true } : {})
					},
					cancelText: '取消',
					onOk: () => action.onClick(record)
				})
			}
		}
	})

	return (
		<Space size={4}>
			{showList.map((action, index) => {
				const title = resolve(action.title, record)
				const loading = isLoading(action, record)
				const button = (
					<Button
						// biome-ignore lint/suspicious/noArrayIndexKey: actions 是静态配置，顺序稳定不会重排
						key={index}
						type='link'
						size='small'
						aria-label={typeof title === 'string' || typeof title === 'number' ? String(title) : undefined}
						aria-busy={loading || undefined}
						autoInsertSpace={false}
						danger={action.danger}
						disabled={action.disabled?.(record)}
						loading={loading}
						// antd 在 loading 结束后仍会播放退场动画，图标始终不占宽
						styles={{
							root: loading ? { opacity: 1 } : undefined,
							icon: {
								position: 'absolute',
								justifyContent: 'center',
								margin: 0,
								pointerEvents: 'none',
								fontSize: '1.2em',
								color: token.colorLink
							}
						}}
						onClick={(e: MouseEvent) => {
							e.stopPropagation()
							if (!action.confirm) action.onClick(record)
						}}
					>
						{loading ? (
							<span style={{ opacity: 0, pointerEvents: 'none' }}>{action.icon ?? title}</span>
						) : action.icon ? (
							<Tooltip title={title}>{action.icon}</Tooltip>
						) : (
							title
						)}
					</Button>
				)
				if (!action.confirm) return button
				return (
					<Popconfirm
						// biome-ignore lint/suspicious/noArrayIndexKey: 同上，静态配置顺序稳定
						key={index}
						title={confirmTitle(action, record, title)}
						description={resolve(action.confirmDescription, record)}
						placement='topRight'
						okText={resolve(action.okText, record) ?? '确认'}
						cancelText='取消'
						okButtonProps={{
							autoInsertSpace: false,
							...(loading ? { disabled: true } : {}),
							...(action.danger ? { danger: true } : {})
						}}
						onConfirm={e => {
							e?.stopPropagation()
							if (!loading) action.onClick(record)
						}}
						onCancel={e => e?.stopPropagation()}
					>
						{button}
					</Popconfirm>
				)
			})}
			{moreList.length > 0 && (
				<Dropdown menu={{ items: moreItems }} trigger={['hover', 'click']} placement='bottomRight'>
					<Button
						type='link'
						size='small'
						icon={<EllipsisOutlined />}
						aria-label='更多操作'
						aria-haspopup='menu'
						onClick={(e: MouseEvent) => e.stopPropagation()}
					/>
				</Dropdown>
			)}
		</Space>
	)
}

// 强制显式传入稳定 rowKey，避免生成随机键破坏选择与展开状态
export function DataTable<RecordType extends object = Record<string, unknown>>({
	className,
	autoHeight = false,
	showIndex = false,
	indexFixed = false,
	emptyPlaceholder = '--',
	scroll,
	actions,
	maxAction,
	emptyAction,
	actionFixed,
	actionColumn: actionColumnProps,
	columns,
	pagination,
	onChange,
	// 默认紧凑尺寸，使用方可传 size 覆盖
	size = 'small',
	...props
}: DataTableProps<RecordType>) {
	const paginationConfig = pagination === false ? undefined : pagination
	const [page, setPage] = useState(() => ({
		current: paginationConfig?.defaultCurrent ?? 1,
		pageSize: paginationConfig?.defaultPageSize ?? 10
	}))
	const current = paginationConfig?.current ?? page.current
	const pageSize = paginationConfig?.pageSize ?? page.pageSize
	const total = paginationConfig?.total || props.dataSource?.length || 0
	const maxPage = Math.ceil(total / pageSize) || 1
	const indexOffset = pagination === false ? 0 : (Math.min(current, maxPage) - 1) * pageSize
	const handleChange: NonNullable<DataTableProps<RecordType>['onChange']> = (...args) => {
		if (pagination !== false) {
			setPage({ current: args[0].current ?? 1, pageSize: args[0].pageSize ?? 10 })
		}
		onChange?.(...args)
	}
	const fitHeight = autoHeight && scroll?.y == null && !props.virtual
	// “更多”菜单的确认框挂在表格外，避免 portal 内点击冒泡到行
	const [modal, modalHolder] = Modal.useModal()
	const tableClassName = `crud-kit-table${fitHeight ? ' crud-kit-table-auto-height' : ''}${className ? ` ${className}` : ''}`
	const actionColumn: TableColumnType<RecordType> | undefined = actions?.length
		? {
				title: '操作',
				key: 'crud-kit-action',
				align: actions.length > 1 ? 'right' : 'center',
				fixed: actionFixed ? 'right' : undefined,
				...actionColumnProps,
				render: (_, record) => (
					<ActionCell record={record} actions={actions} maxAction={maxAction} emptyAction={emptyAction} modal={modal} />
				)
			}
		: undefined
	const mappedColumns = mapColumns(columns, emptyPlaceholder)
	const tableColumns = actionColumn ? [...(mappedColumns ?? []), actionColumn] : mappedColumns
	const indexColumn: TableColumnType<RecordType> = {
		title: '序号',
		key: 'crud-kit-index',
		fixed: indexFixed ? 'left' : undefined,
		width: 64,
		align: 'center',
		render: (_, _record, index) => indexOffset + index + 1
	}

	return (
		<>
			{modalHolder}
			<Table<RecordType>
				{...props}
				pagination={pagination}
				onChange={handleChange}
				size={size}
				scroll={fitHeight ? { ...scroll, y: '100%' } : scroll}
				columns={showIndex ? [indexColumn, ...(tableColumns ?? [])] : tableColumns}
				className={tableClassName}
			/>
		</>
	)
}
