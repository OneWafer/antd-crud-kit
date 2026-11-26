import type { Key } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CrudEditor, CrudError, CrudQuery, UseCrudOptions } from './types'

export type { CrudEditor, CrudError, CrudQuery, CrudResult, UseCrudOptions } from './types'

function validatePage(current: number, pageSize: number) {
	if (!Number.isSafeInteger(current) || current < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1)
		throw new RangeError('current 和 pageSize 必须是正安全整数')
}

export function useCrud<
	RecordType extends object,
	Filter extends object = Record<string, unknown>,
	Values extends object = Partial<RecordType>,
	Detail = RecordType
>(options: UseCrudOptions<RecordType, Filter, Values, Detail>) {
	const optionsRef = useRef(options)
	optionsRef.current = options
	const [initial] = useState(() => {
		const current = options.initialCurrent ?? 1
		const pageSize = options.initialPageSize ?? 10
		validatePage(current, pageSize)
		return {
			query: { filter: { ...options.initialFilter }, current, pageSize },
			autoSearch: options.autoSearch ?? true
		}
	})
	const [query, setQuery] = useState<CrudQuery<Filter>>(initial.query)
	const queryRef = useRef(query)
	const [data, setData] = useState<RecordType[]>([])
	const [total, setTotal] = useState(0)
	const [error, setError] = useState<CrudError | null>(null)
	const [listLoading, setListLoading] = useState(false)
	const [saveLoading, setSaveLoading] = useState(false)
	const [deleteLoading, setDeleteLoading] = useState(false)
	const [editor, setEditor] = useState<CrudEditor<RecordType, Values> | null>(null)
	const editorRef = useRef(editor)
	const [selection, setSelection] = useState<{ keys: Key[]; records: RecordType[] }>({ keys: [], records: [] })
	const selectionRef = useRef(selection)
	const [detail, setDetail] = useState<Detail>()
	const [detailOpen, setDetailOpen] = useState(false)
	const [detailLoading, setDetailLoading] = useState(false)
	const mounted = useRef(false)
	const listRequest = useRef<AbortController | null>(null)
	const mutationRequest = useRef<AbortController | null>(null)
	const detailRequest = useRef<AbortController | null>(null)

	const clearSelection = useCallback(() => {
		selectionRef.current = { keys: [], records: [] }
		setSelection(selectionRef.current)
	}, [])

	const load = useCallback(
		async (next: CrudQuery<Filter>): Promise<boolean> => {
			if (!mounted.current) return false
			listRequest.current?.abort()
			const controller = new AbortController()
			listRequest.current = controller
			const previous = queryRef.current
			if (next.current !== previous.current || next.pageSize !== previous.pageSize || next.filter !== previous.filter) {
				setData([])
				setTotal(0)
			}
			queryRef.current = next
			setQuery(next)
			setListLoading(true)
			setError(null)
			clearSelection()
			try {
				const result = await optionsRef.current.list(next, controller.signal)
				if (!mounted.current || controller.signal.aborted || listRequest.current !== controller) return false
				if (!result || !Array.isArray(result.data) || !Number.isSafeInteger(result.total) || result.total < 0)
					throw new TypeError('list 必须返回 data 数组及非负安全整数 total')
				const lastPage = Math.max(1, Math.ceil(result.total / next.pageSize))
				// 服务端总数变少时重新取有效页，不能只改页码却保留旧页数据
				if (next.current > lastPage) return await load({ ...next, current: lastPage })
				setData(result.data)
				setTotal(result.total)
				clearSelection()
				return true
			} catch (cause) {
				if (mounted.current && !controller.signal.aborted && listRequest.current === controller)
					setError({ operation: 'list', cause })
				return false
			} finally {
				if (mounted.current && listRequest.current === controller) {
					listRequest.current = null
					setListLoading(false)
				}
			}
		},
		[clearSelection]
	)

	const refresh = useCallback(() => load(queryRef.current), [load])
	const search = useCallback(
		(filter: Filter) => load({ ...queryRef.current, filter: { ...filter }, current: 1 }),
		[load]
	)
	const reset = useCallback(() => search(initial.query.filter), [initial, search])
	const setPage = useCallback(
		(current: number, pageSize: number) => {
			validatePage(current, pageSize)
			return load({ ...queryRef.current, current, pageSize })
		},
		[load]
	)

	const changeSelection = useCallback((keys: Key[], records: RecordType[]) => {
		selectionRef.current = { keys: [...keys], records: [...records] }
		setSelection(selectionRef.current)
	}, [])
	const changeEditor = useCallback((next: CrudEditor<RecordType, Values> | null) => {
		editorRef.current = next
		setEditor(next)
	}, [])
	const openCreate = useCallback((values?: Values) => changeEditor({ mode: 'create', values }), [changeEditor])
	const openEdit = useCallback(
		(record: RecordType, values: Values) => changeEditor({ mode: 'edit', record, values }),
		[changeEditor]
	)
	const closeEditor = useCallback(() => changeEditor(null), [changeEditor])

	const mutate = useCallback(
		async (
			operation: 'save' | 'remove',
			request: ((signal: AbortSignal) => Promise<unknown>) | undefined,
			onSuccess?: () => void
		): Promise<boolean> => {
			if (!mounted.current || mutationRequest.current) return false
			if (!request) {
				setError({ operation, cause: new Error('未配置对应的业务请求') })
				return false
			}
			const controller = new AbortController()
			mutationRequest.current = controller
			const setLoading = operation === 'save' ? setSaveLoading : setDeleteLoading
			setLoading(true)
			setError(null)
			try {
				await request(controller.signal)
				if (!mounted.current || controller.signal.aborted) return false
				onSuccess?.()
				await refresh()
				// 写入已成功；刷新失败由 list 错误反馈，不把它当成写入失败而重复提交
				return true
			} catch (cause) {
				if (mounted.current && !controller.signal.aborted) setError({ operation, cause })
				return false
			} finally {
				if (mounted.current && mutationRequest.current === controller) {
					mutationRequest.current = null
					setLoading(false)
				}
			}
		},
		[refresh]
	)

	const submit = useCallback(
		(values: Values): Promise<boolean> => {
			const currentEditor = editorRef.current
			if (!currentEditor) return Promise.resolve(false)
			const { create, update } = optionsRef.current
			const request =
				currentEditor.mode === 'create'
					? create && ((signal: AbortSignal) => create(values, signal))
					: update && ((signal: AbortSignal) => update(values, currentEditor.record, signal))
			return mutate('save', request, () => {
				if (editorRef.current === currentEditor) closeEditor()
			})
		},
		[mutate, closeEditor]
	)
	const remove = useCallback(
		(record: RecordType) => {
			const request = optionsRef.current.remove
			return mutate('remove', request && (signal => request(record, signal)))
		},
		[mutate]
	)
	const removeSelected = useCallback(() => {
		const records = [...selectionRef.current.records]
		if (!records.length) return Promise.resolve(false)
		const request = optionsRef.current.removeMany
		return mutate('remove', request && (signal => request(records, signal)))
	}, [mutate])

	const closeDetail = useCallback(() => {
		detailRequest.current?.abort()
		detailRequest.current = null
		setDetailOpen(false)
		setDetailLoading(false)
		setDetail(undefined)
	}, [])
	const openDetail = useCallback(async (record: RecordType): Promise<boolean> => {
		if (!mounted.current) return false
		const request = optionsRef.current.detail
		if (!request) {
			setError({ operation: 'detail', cause: new Error('未配置详情请求') })
			return false
		}
		detailRequest.current?.abort()
		const controller = new AbortController()
		detailRequest.current = controller
		setDetailOpen(true)
		setDetail(undefined)
		setDetailLoading(true)
		setError(null)
		try {
			const result = await request(record, controller.signal)
			if (!mounted.current || controller.signal.aborted || detailRequest.current !== controller) return false
			setDetail(() => result)
			return true
		} catch (cause) {
			if (mounted.current && !controller.signal.aborted && detailRequest.current === controller)
				setError({ operation: 'detail', cause })
			return false
		} finally {
			if (mounted.current && detailRequest.current === controller) {
				detailRequest.current = null
				setDetailLoading(false)
			}
		}
	}, [])

	useEffect(() => {
		mounted.current = true
		if (initial.autoSearch) void load(initial.query)
		return () => {
			mounted.current = false
			listRequest.current?.abort()
			mutationRequest.current?.abort()
			detailRequest.current?.abort()
		}
	}, [initial, load])

	return {
		data,
		query,
		pagination: { current: query.current, pageSize: query.pageSize, total, onChange: setPage },
		listLoading,
		saveLoading,
		deleteLoading,
		error,
		refresh,
		search,
		reset,
		setPage,
		editor,
		openCreate,
		openEdit,
		closeEditor,
		submit,
		remove,
		removeSelected,
		selectedRows: selection.records,
		rowSelection: { selectedRowKeys: selection.keys, onChange: changeSelection },
		clearSelection,
		detail,
		detailOpen,
		detailLoading,
		openDetail,
		closeDetail
	}
}
