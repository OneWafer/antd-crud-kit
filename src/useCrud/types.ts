export interface CrudQuery<Filter> {
	filter: Filter
	current: number
	pageSize: number
}

export interface CrudResult<RecordType> {
	data: RecordType[]
	total: number
}

export interface CrudError {
	operation: 'list' | 'save' | 'remove' | 'detail'
	cause: unknown
}

export type CrudEditor<RecordType, Values> =
	| { mode: 'create'; values?: Values }
	| { mode: 'edit'; record: RecordType; values: Values }

export interface UseCrudOptions<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType
> {
	/** 查询与重置的初始条件；应与 SearchForm.initialValues 一致 */
	initialFilter: Filter
	/** 只在挂载时读取，默认 true */
	autoSearch?: boolean
	initialCurrent?: number
	initialPageSize?: number
	/** 服务端分页，业务方将响应适配为 { data, total } */
	list: (query: CrudQuery<Filter>, signal: AbortSignal) => Promise<CrudResult<RecordType>>
	create?: (values: Values, signal: AbortSignal) => Promise<unknown>
	update?: (values: Values, record: RecordType, signal: AbortSignal) => Promise<unknown>
	remove?: (record: RecordType, signal: AbortSignal) => Promise<unknown>
	/** 批量操作必须显式配置；不循环调用 remove，避免隐藏的部分成功 */
	removeMany?: (records: RecordType[], signal: AbortSignal) => Promise<unknown>
	detail?: (record: RecordType, signal: AbortSignal) => Promise<Detail>
}
