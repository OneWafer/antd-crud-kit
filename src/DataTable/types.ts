import type { TableColumnType, TableProps } from 'antd'
import type { ReactNode } from 'react'

/** 操作项：icon 由使用方注入 ReactNode（如 @ant-design/icons 元素），库不绑定图标体系 */
export interface TableAction<RecordType = Record<string, unknown>> {
	title?: ReactNode | ((record: RecordType) => ReactNode)
	// 传 icon 即图标按钮模式（Tooltip 提示 title），不传即文字按钮模式
	icon?: ReactNode
	confirm?: boolean
	confirmText?: ReactNode | ((record: RecordType) => ReactNode)
	/** Popconfirm / 确认框的补充说明，仅 confirm 时展示 */
	confirmDescription?: ReactNode | ((record: RecordType) => ReactNode)
	/** 确认按钮文案，默认「确认」 */
	okText?: ReactNode | ((record: RecordType) => ReactNode)
	/** 危险操作：文字按钮与确认按钮使用 danger 样式 */
	danger?: boolean
	disabled?: (record: RecordType) => boolean
	loading?: boolean | ((record: RecordType) => boolean)
	hidden?: (record: RecordType) => boolean
	onClick: (record: RecordType) => void
}

export type DataTableProps<RecordType extends object = Record<string, unknown>> = Omit<
	TableProps<RecordType>,
	'rowKey' | 'children'
> & {
	rowKey: NonNullable<TableProps<RecordType>['rowKey']>
	/** 填满父容器可用高度，父容器需限定高度；显式 scroll.y 优先，virtual 不启用此模式 */
	autoHeight?: boolean
	/** 显示业务列前的序号列，默认关闭，按页码和每页条数跨页连续编号 */
	showIndex?: boolean
	/** 序号列固定在左侧，默认关闭；需同时开启 showIndex 并配置 scroll.x */
	indexFixed?: boolean
	/** 默认字段列的空值占位，默认 '--'；仅替换 null、undefined、''，传 null 可保持空白 */
	emptyPlaceholder?: ReactNode
	actions?: TableAction<RecordType>[]
	/** 行内操作全部被 hidden 隐藏时渲染的占位内容，不传保持空白 */
	emptyAction?: ReactNode
	/** 可见操作超过 N 个时，前 N 个平铺，其余通过 Ellipsis 图标悬停展开 */
	maxAction?: number
	// antd 的 fixed 需配合 scroll.x 才生效
	actionFixed?: boolean
	/** 覆盖自动操作列的 title、width、fixed、align 等，render 由组件生成 */
	actionColumn?: Omit<TableColumnType<RecordType>, 'render'>
}
