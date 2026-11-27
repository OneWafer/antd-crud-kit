import type { ButtonProps, ModalProps } from 'antd'
import type { CSSProperties, ReactNode } from 'react'
import type { DataTableProps, TableAction } from '../DataTable'
import type { WidgetRegistry } from '../FormFields'
import type { ModalFormProps } from '../ModalForm'
import type { SearchFormProps } from '../SearchForm'
import type { UseCrudOptions, useCrud } from '../useCrud'

export type CrudPageContext<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType
> = ReturnType<typeof useCrud<RecordType, Filter, Values, Detail>>

type ModalSettings = Omit<
	ModalProps,
	'open' | 'onOk' | 'onCancel' | 'confirmLoading' | 'afterClose' | 'afterOpenChange' | 'children' | 'footer'
>

export type CrudToolbarItem<
	RecordType extends object,
	Filter extends object,
	Values extends object,
	Detail = RecordType
> = Pick<ButtonProps, 'icon' | 'type' | 'danger'> & {
	key: string
	title: ReactNode
	hidden?: (crud: CrudPageContext<RecordType, Filter, Values, Detail>) => boolean
	disabled?: (crud: CrudPageContext<RecordType, Filter, Values, Detail>) => boolean
} & (
		| { action: 'create' | 'refresh' | 'removeSelected' }
		| { onClick: (crud: CrudPageContext<RecordType, Filter, Values, Detail>) => void | Promise<void> }
	)

export type CrudPageAction<
	RecordType extends object,
	Filter extends object,
	Values extends object,
	Detail = RecordType
> = Omit<TableAction<RecordType>, 'onClick'> & { key: string } & (
		| { action: 'edit' | 'remove' | 'detail' }
		| {
				onClick: (record: RecordType, crud: CrudPageContext<RecordType, Filter, Values, Detail>) => void | Promise<void>
				/** 配置后错误交给该回调反馈（如 message.error），不再进入页面级 Alert */
				onError?: (cause: unknown) => void
		  }
	)

export interface CrudPageConfig<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType,
	Custom extends WidgetRegistry = Record<never, never>
> {
	title?: ReactNode
	/** 内置操作与弹窗的对象名称，默认“记录” */
	entityName?: string
	initialFilter: Filter
	autoSearch?: boolean
	initialCurrent?: number
	initialPageSize?: number
	request: Omit<
		UseCrudOptions<RecordType, Filter, Values, Detail>,
		'initialFilter' | 'autoSearch' | 'initialCurrent' | 'initialPageSize'
	>
	rowKey: DataTableProps<RecordType>['rowKey']
	search?: Omit<SearchFormProps<Filter, Custom>, 'initialValues' | 'onSearch' | 'onReset' | 'loading' | 'form'>
	table: Omit<
		DataTableProps<RecordType>,
		'rowKey' | 'dataSource' | 'loading' | 'pagination' | 'rowSelection' | 'actions' | 'autoHeight'
	> & {
		columns: NonNullable<DataTableProps<RecordType>['columns']>
		pagination?: Omit<
			Exclude<DataTableProps<RecordType>['pagination'], boolean | undefined>,
			'current' | 'defaultCurrent' | 'pageSize' | 'defaultPageSize' | 'total' | 'onChange' | 'onShowSizeChange'
		>
		/** 默认在配置 removeMany 时启用；不支持跨页保留选择 */
		rowSelection?:
			| false
			| Omit<
					NonNullable<DataTableProps<RecordType>['rowSelection']>,
					'selectedRowKeys' | 'defaultSelectedRowKeys' | 'onChange' | 'preserveSelectedRowKeys'
			  >
	}
	form?: Omit<
		ModalFormProps<Values, Custom>,
		| 'open'
		| 'values'
		| 'onOk'
		| 'onCancel'
		| 'confirmLoading'
		| 'title'
		| 'form'
		| 'name'
		| 'footer'
		| 'forceRender'
		| 'destroyOnHidden'
		| 'destroyOnClose'
		| 'afterClose'
		| 'afterOpenChange'
	> & {
		createValues?: Values
		/** 配置 update 时必传，不强制将表格记录转换为表单值 */
		toValues?: (record: RecordType) => Values
	}
	detail?: ModalSettings & { render: (detail: Detail) => ReactNode }
	/** 不传时按请求能力生成新建、刷新、批量删除；传 [] 关闭工具栏 */
	toolbar?: CrudToolbarItem<RecordType, Filter, Values, Detail>[]
	/** 不传时按请求能力生成详情、编辑、删除；传 [] 关闭行操作 */
	actions?: CrudPageAction<RecordType, Filter, Values, Detail>[]
	/** 填满限定高度父容器，默认 false */
	autoHeight?: boolean
}

export interface CrudPageProps<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType,
	Custom extends WidgetRegistry = Record<never, never>
> {
	config: CrudPageConfig<RecordType, Filter, Values, Detail, Custom>
	className?: string
	style?: CSSProperties
}
