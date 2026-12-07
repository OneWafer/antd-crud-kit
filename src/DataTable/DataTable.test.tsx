import { EditOutlined } from '@ant-design/icons'
import { composeStories } from '@storybook/react-vite'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { TableColumnsType } from 'antd'
import { describe, expect, it, vi } from 'vitest'
import type { DataTableProps, TableAction } from '../index'
import { DataTable } from '../index'
import * as stories from './DataTable.stories'

const { ActionLoading, WithActions: ActionTable, MoreActions } = composeStories(stories)

interface User {
	id: number
	name: string
}

const columns = [{ title: '姓名', dataIndex: 'name' }]
const dataSource = [
	{ id: 7, name: '示例用户' },
	{ id: 8, name: '其他用户' }
]
const pagedUsers = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `用户${index + 1}` }))
const getIndexes = (container: HTMLElement) =>
	Array.from(container.querySelectorAll('tr[data-row-key]'), row => row.querySelector('td')?.textContent)

describe('DataTable 骨架', () => {
	it('仅接受 columns，业务列与序号、操作列可以同时存在', () => {
		// @ts-expect-error 不支持 Table.Column children，避免增强列覆盖业务列
		const invalid: DataTableProps<User> = { rowKey: 'id', children: null }
		void invalid
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				showIndex
				actions={[{ title: '编辑', onClick: () => {} }]}
			/>
		)
		expect(screen.getByRole('columnheader', { name: '姓名' })).toBeTruthy()
		expect(screen.getByRole('columnheader', { name: '序号' })).toBeTruthy()
		expect(screen.getByRole('columnheader', { name: '操作' })).toBeTruthy()
		expect(screen.getByRole('cell', { name: '示例用户' })).toBeTruthy()
	})

	it('默认空值占位只替换 null、undefined 和空字符串，可自定义或关闭，不改变原数据', () => {
		const values = { id: 1, nil: null, empty: '', zero: 0, flag: false, space: ' ', list: [] }
		const cols = ['nil', 'missing', 'empty', 'zero', 'flag', 'space', 'list'].map(dataIndex => ({
			title: dataIndex,
			dataIndex
		}))
		const { container, rerender } = render(
			<DataTable rowKey='id' columns={cols} dataSource={[values]} pagination={false} />
		)
		const cells = () => Array.from(container.querySelectorAll('tr[data-row-key] > td'), cell => cell.textContent)
		expect(cells()).toEqual(['--', '--', '--', '0', '', ' ', ''])
		rerender(
			<DataTable
				rowKey='id'
				columns={cols}
				dataSource={[values]}
				pagination={false}
				emptyPlaceholder={<em>未设置</em>}
			/>
		)
		expect(cells()).toEqual(['未设置', '未设置', '未设置', '0', '', ' ', ''])
		rerender(<DataTable rowKey='id' columns={cols} dataSource={[values]} pagination={false} emptyPlaceholder={null} />)
		expect(cells()).toEqual(['', '', '', '0', '', ' ', ''])
		expect(values).toEqual({ id: 1, nil: null, empty: '', zero: 0, flag: false, space: ' ', list: [] })
		expect(cols[0]).toEqual({ title: 'nil', dataIndex: 'nil' })
	})

	it('分组和嵌套字段应用占位，自定义 render 与 RenderedCell 合并单元格完整保留', () => {
		const record = { id: 1, profile: { name: null } }
		const custom = vi.fn(() => null)
		const merged = vi.fn(() => ({ children: '合并内容', props: { colSpan: 2 } }))
		const cols: TableColumnsType<typeof record> = [
			{
				title: '资料',
				children: [
					{ title: '嵌套姓名', dataIndex: ['profile', 'name'] },
					{ title: '自定义空白', dataIndex: ['profile', 'name'], ellipsis: true, render: custom },
					{ title: '合并', dataIndex: ['profile', 'name'], render: merged },
					{ title: '被合并', dataIndex: ['profile', 'name'], onCell: () => ({ colSpan: 0 }) }
				]
			}
		]
		const { container } = render(<DataTable rowKey='id' columns={cols} dataSource={[record]} pagination={false} />)
		expect(Array.from(container.querySelectorAll('tr[data-row-key] > td'), cell => cell.textContent)).toEqual([
			'--',
			'',
			'合并内容'
		])
		expect(container.querySelector('td[colspan="2"]')?.textContent).toBe('合并内容')
		expect(container.querySelector('.crud-kit-table-ellipsis')).toBeNull()
		expect(custom).toHaveBeenCalledWith(null, record, 0)
		expect(merged).toHaveBeenCalledWith(null, record, 0)
		expect('children' in cols[0] && cols[0].children[1].render).toBe(custom)
		expect('children' in cols[0] && cols[0].children[1].ellipsis).toBe(true)
	})

	it('省略列只在溢出时显示 Tooltip，短文本再次变窄后仍可触发，不永久禁用鼠标', async () => {
		const text = '原始完整文本'
		const { container } = render(
			<DataTable
				rowKey='id'
				columns={[{ title: '内容', dataIndex: 'name', width: 100, ellipsis: true }]}
				dataSource={[{ id: 1, name: text }]}
				pagination={false}
			/>
		)
		const span = container.querySelector('.crud-kit-table-ellipsis') as HTMLElement
		Object.defineProperty(span, 'clientWidth', { configurable: true, value: 120 })
		Object.defineProperty(span, 'scrollWidth', { configurable: true, value: 100 })
		fireEvent.focus(span)
		expect(span.classList.contains('ant-tooltip-open')).toBe(false)
		fireEvent.blur(span)
		fireEvent.mouseOver(span)
		expect(screen.queryByRole('tooltip')).toBeNull()
		expect(span.style.pointerEvents).not.toBe('none')
		fireEvent.mouseOut(span)
		Object.defineProperty(span, 'clientWidth', { configurable: true, value: 50 })
		fireEvent.mouseOver(span)
		expect((await screen.findByRole('tooltip')).textContent).toBe(text)
		expect(span.closest('td')?.hasAttribute('title')).toBe(false)
		expect(span.closest('td')?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
	})

	it.each(['键盘可读的长文本', 0])('键盘聚焦省略文本 %s 也显示完整 Tooltip', async text => {
		const { container } = render(
			<DataTable
				rowKey='id'
				columns={[{ title: '内容', dataIndex: 'name', ellipsis: { showTitle: false } }]}
				dataSource={[{ id: 1, name: text }]}
				pagination={false}
			/>
		)
		const span = container.querySelector('.crud-kit-table-ellipsis') as HTMLElement
		Object.defineProperty(span, 'clientWidth', { value: 20 })
		Object.defineProperty(span, 'scrollWidth', { value: 100 })
		expect(span.tabIndex).toBe(0)
		fireEvent.focus(span)
		expect((await screen.findByRole('tooltip')).textContent).toBe(String(text))
		expect(span.classList.contains('ant-tooltip-open')).toBe(true)
		fireEvent.keyDown(span, { key: 'Escape' })
		expect(span.classList.contains('ant-tooltip-open')).toBe(false)
		fireEvent.blur(span)
		fireEvent.focus(span)
		expect(span.classList.contains('ant-tooltip-open')).toBe(true)
		fireEvent.blur(span)
		expect(span.classList.contains('ant-tooltip-open')).toBe(false)
	})

	it('ellipsis=false 不增强，显式 showTitle=true 保留原生 title，空值不添加 Tooltip', () => {
		const { container } = render(
			<DataTable
				rowKey='id'
				columns={[
					{ title: '普通', dataIndex: 'name', ellipsis: false },
					{ title: '原生标题', dataIndex: 'name', ellipsis: { showTitle: true } },
					{ title: '空值', dataIndex: 'missing', ellipsis: true }
				]}
				dataSource={[{ id: 1, name: '完整名称' }]}
				pagination={false}
			/>
		)
		const cells = container.querySelectorAll('tr[data-row-key] > td')
		expect(cells[0].getAttribute('title')).toBeNull()
		expect(cells[1].getAttribute('title')).toBe('完整名称')
		expect(cells[2].textContent).toBe('--')
		expect(container.querySelector('.crud-kit-table-ellipsis')).toBeNull()
	})

	it('序号固定默认关闭，可与选择列及右固定操作列共存，不改变跨页编号', () => {
		const onClick = vi.fn()
		const props = {
			rowKey: 'id',
			columns,
			dataSource: pagedUsers,
			pagination: { current: 2, pageSize: 10 },
			scroll: { x: 900 },
			rowSelection: { fixed: true }
		}
		const { container, rerender } = render(<DataTable<User> {...props} showIndex />)
		expect(screen.getByRole('columnheader', { name: '序号' }).classList.contains('ant-table-cell-fix-start')).toBe(
			false
		)
		rerender(<DataTable<User> {...props} showIndex indexFixed actions={[{ title: '编辑', onClick }]} actionFixed />)
		expect(screen.getByRole('columnheader', { name: '序号' }).classList.contains('ant-table-cell-fix-start')).toBe(true)
		expect(screen.getByRole('columnheader', { name: '操作' }).classList.contains('ant-table-cell-fix-end')).toBe(true)
		expect(container.querySelector('tr[data-row-key="11"] > td:nth-child(2)')?.textContent).toBe('11')
		fireEvent.click(screen.getAllByRole('button', { name: '编辑' })[0])
		expect(onClick).toHaveBeenCalledWith(pagedUsers[10])
		rerender(<DataTable<User> {...props} indexFixed />)
		expect(screen.queryByRole('columnheader', { name: '序号' })).toBeNull()
	})

	it('三项增强的示例保留空值、零值、固定序号与第二页编号，文档提供可复制源码', () => {
		const { CellDisplay } = composeStories(stories)
		const { container } = render(<CellDisplay />)
		expect(screen.getByRole('columnheader', { name: '序号' }).classList.contains('ant-table-cell-fix-start')).toBe(true)
		const cells = container.querySelectorAll('tr[data-row-key="1"] > td')
		expect(Array.from(cells, cell => cell.textContent)).toEqual(['1', '示例用户1', '--', '--', '0'])
		expect(container.querySelector('tr[data-row-key="3"] > td:nth-child(3) .crud-kit-table-ellipsis')).not.toBeNull()
		fireEvent.click(screen.getByTitle('2').querySelector('a') as Element)
		expect(getIndexes(container)).toEqual(['11', '12'])
		const source = CellDisplay.parameters.docs.source
		expect(source.type).toBe('code')
		expect(source.code).toContain("import 'antd-crud-kit/style.css'")
		expect(source.code).toContain('indexFixed')
		expect(source.code).toContain('ellipsis: true')
		expect(source.code).toContain('pageSize: 10')
		expect(source.code).not.toMatch(/__INTERNAL__|getInternalHooks|\.\.\.args|@storybook/)
	})

	it('透传列、数据、稳定 rowKey 与自定义样式', () => {
		const { container } = render(
			<DataTable<User>
				rowKey='id'
				className='custom-table'
				style={{ maxWidth: 800 }}
				pagination={false}
				columns={[{ title: '姓名', dataIndex: 'name' }]}
				dataSource={[{ id: 7, name: '示例用户' }]}
			/>
		)

		expect(screen.getByRole('columnheader', { name: '姓名' })).toBeTruthy()
		expect(screen.getByRole('cell', { name: '示例用户' })).toBeTruthy()
		expect(container.querySelector('tr[data-row-key="7"]')).not.toBeNull()
		expect(container.querySelector('.custom-table')?.classList.contains('crud-kit-table')).toBe(true)
		expect((container.querySelector('.custom-table') as HTMLElement).style.maxWidth).toBe('800px')
	})

	it('序号默认关闭，开启后位于业务列之前，关闭恢复原列且不改变记录或操作', () => {
		const onClick = vi.fn()
		const { container, rerender } = render(
			<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} />
		)
		expect(screen.queryByRole('columnheader', { name: '序号' })).toBeNull()
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={false}
				showIndex
				actions={[{ title: '编辑', onClick }]}
			/>
		)
		expect(screen.getAllByRole('columnheader').map(header => header.textContent)).toEqual(['序号', '姓名', '操作'])
		const rows = container.querySelectorAll('tr[data-row-key]')
		expect(Array.from(rows, row => row.querySelector('td')?.textContent)).toEqual(['1', '2'])
		expect(rows[0].getAttribute('data-row-key')).toBe('7')
		expect(rows[1].getAttribute('data-row-key')).toBe('8')
		fireEvent.click(screen.getAllByRole('button', { name: '编辑' })[0])
		expect(onClick).toHaveBeenCalledWith(dataSource[0])
		expect(columns).toEqual([{ title: '姓名', dataIndex: 'name' }])
		expect(dataSource[0]).toEqual({ id: 7, name: '示例用户' })
		rerender(
			<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} showIndex={false} />
		)
		expect(screen.queryByRole('columnheader', { name: '序号' })).toBeNull()
	})

	it('序号示例兼容自适应高度，翻页后跨页连续编号', () => {
		const { WithIndex } = composeStories(stories)
		const { container } = render(<WithIndex />)
		expect(container.querySelector('.crud-kit-table-auto-height')).not.toBeNull()
		const indexes = () =>
			Array.from(container.querySelectorAll('tr[data-row-key]'), row => row.querySelector('td')?.textContent)
		expect(indexes()).toEqual(Array.from({ length: 10 }, (_, index) => String(index + 1)))
		fireEvent.click(screen.getByTitle('2').querySelector('a') as Element)
		expect(indexes()).toEqual(['11', '12'])
		expect(container.querySelector('tr[data-row-key="11"]')).not.toBeNull()
		fireEvent.click(screen.getByTitle('1').querySelector('a') as Element)
		expect(indexes()).toEqual(Array.from({ length: 10 }, (_, index) => String(index + 1)))
	})

	it('受控分页连续编号，等待父组件更新页码且保留全部分页回调参数', () => {
		const onChange = vi.fn()
		const onPageChange = vi.fn()
		const { container, rerender } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={{ current: 2, pageSize: 10, total: 30, onChange: onPageChange }}
				onChange={onChange}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['11', '12'])
		fireEvent.click(screen.getByTitle('3').querySelector('a') as Element)
		expect(onPageChange).toHaveBeenCalledExactlyOnceWith(3, 10)
		expect(onChange).toHaveBeenCalledTimes(1)
		expect(onChange.mock.calls[0]).toEqual([
			expect.objectContaining({ current: 3, pageSize: 10, total: 30 }),
			{},
			{},
			{ currentDataSource: dataSource, action: 'paginate' }
		])
		expect(getIndexes(container)).toEqual(['11', '12'])
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={{ current: 3, pageSize: 10, total: 30 }}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['21', '22'])
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={{ current: 2, pageSize: 5, total: 30 }}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['6', '7'])
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={{ current: 3, pageSize: 5, total: 10 }}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['6', '7'])
	})

	it('默认分页翻页后再开启序号，不分页时从 1 开始，恢复分页后保持页码', () => {
		const { container, rerender } = render(<DataTable<User> rowKey='id' columns={columns} dataSource={pagedUsers} />)
		fireEvent.click(screen.getByTitle('2').querySelector('a') as Element)
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={pagedUsers} showIndex />)
		expect(getIndexes(container)).toEqual(Array.from({ length: 10 }, (_, index) => String(index + 11)))
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={pagedUsers} pagination={false} showIndex />)
		expect(getIndexes(container)).toEqual(Array.from({ length: 25 }, (_, index) => String(index + 1)))
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={pagedUsers} showIndex />)
		expect(getIndexes(container)[0]).toBe('11')
	})

	it('defaultCurrent/defaultPageSize 仅初始化，数据缩减时序号跟随有效页码回退', () => {
		const { container, rerender } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={pagedUsers}
				pagination={{ defaultCurrent: 3, defaultPageSize: 5 }}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['11', '12', '13', '14', '15'])
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={pagedUsers}
				pagination={{ defaultCurrent: 1, defaultPageSize: 10 }}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['11', '12', '13', '14', '15'])
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={pagedUsers.slice(0, 7)} showIndex />)
		expect(getIndexes(container)).toEqual(['6', '7'])
	})

	it('切换每页条数后按新 pageSize 编号，不重复触发回调', async () => {
		const onChange = vi.fn()
		const onPageChange = vi.fn()
		const onShowSizeChange = vi.fn()
		const { container } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={pagedUsers}
				pagination={{
					defaultCurrent: 2,
					defaultPageSize: 5,
					showSizeChanger: true,
					pageSizeOptions: [5, 10],
					onChange: onPageChange,
					onShowSizeChange
				}}
				onChange={onChange}
				showIndex
			/>
		)
		expect(getIndexes(container)).toEqual(['6', '7', '8', '9', '10'])
		fireEvent.mouseDown(screen.getByRole('combobox'))
		fireEvent.click(await screen.findByText('10 / page'))
		await waitFor(() => expect(getIndexes(container)[0]).toBe('11'))
		expect(getIndexes(container)).toHaveLength(10)
		expect(onShowSizeChange).toHaveBeenCalledExactlyOnceWith(2, 10)
		expect(onPageChange).toHaveBeenCalledTimes(1)
		expect(onPageChange.mock.calls[0].slice(0, 2)).toEqual([2, 10])
		expect(onChange).toHaveBeenCalledTimes(1)
		expect(onChange.mock.calls[0][0]).toMatchObject({ current: 2, pageSize: 10 })
	})

	it('排序保留页码，内置筛选回到第一页后序号从 1 开始', async () => {
		const onChange = vi.fn()
		const onPageChange = vi.fn()
		const { container } = render(
			<DataTable<User>
				rowKey='id'
				columns={[
					{
						title: '姓名',
						dataIndex: 'name',
						sorter: (a, b) => a.id - b.id,
						filters: [{ text: '前两条', value: 'first' }],
						onFilter: (_, record) => record.id <= 2
					}
				]}
				dataSource={pagedUsers}
				pagination={{ defaultCurrent: 2, pageSize: 10, onChange: onPageChange }}
				onChange={onChange}
				showIndex
			/>
		)
		fireEvent.click(screen.getByRole('columnheader', { name: /姓名/ }))
		expect(getIndexes(container)[0]).toBe('11')
		expect(onChange.mock.calls[0][3].action).toBe('sort')
		fireEvent.click(container.querySelector('.ant-table-filter-trigger') as Element)
		fireEvent.click(await screen.findByText('前两条'))
		fireEvent.click(screen.getByRole('button', { name: 'OK' }))
		await waitFor(() => expect(getIndexes(container)).toEqual(['1', '2']))
		expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1, 10)
		expect(onChange).toHaveBeenCalledTimes(2)
		expect(onChange.mock.calls[1][0]).toMatchObject({ current: 1, pageSize: 10 })
		expect(onChange.mock.calls[1][3].action).toBe('filter')
	})

	it('排序和筛选后按可见顺序编号，空表仍保留序号表头', () => {
		const sortedColumns = [{ title: '姓名', dataIndex: 'name', sorter: (a: User, b: User) => a.id - b.id }]
		const { container, rerender } = render(
			<DataTable<User>
				rowKey='id'
				columns={sortedColumns}
				dataSource={[...dataSource].reverse()}
				pagination={false}
				showIndex
			/>
		)
		fireEvent.click(screen.getByRole('columnheader', { name: /姓名/ }))
		expect(
			Array.from(container.querySelectorAll('tr[data-row-key]'), row => [
				row.getAttribute('data-row-key'),
				row.querySelector('td')?.textContent
			])
		).toEqual([
			['7', '1'],
			['8', '2']
		])
		rerender(
			<DataTable<User> rowKey='id' columns={columns} dataSource={[dataSource[1]]} pagination={false} showIndex />
		)
		expect(container.querySelector('tr[data-row-key="8"] > td')?.textContent).toBe('1')
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={[]} pagination={false} showIndex />)
		expect(screen.getByRole('columnheader', { name: '序号' })).toBeTruthy()
		expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(0)
	})

	it('size 默认 small，可传 size 覆盖', () => {
		const { container, rerender } = render(
			<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} />
		)
		expect(container.querySelector('.ant-table-small')).not.toBeNull()
		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} size='middle' />)
		expect(container.querySelector('.ant-table-small')).toBeNull()
	})

	it('autoHeight 启用独立滚动区，保留 scroll.x，关闭后恢复自然高度', () => {
		const { container, rerender } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				autoHeight
				className='custom-table'
				scroll={{ x: 900 }}
				pagination={false}
			/>
		)
		expect(container.querySelector('.custom-table.crud-kit-table-auto-height')).not.toBeNull()
		expect((container.querySelector('.ant-table-body') as HTMLElement).style.maxHeight).toBe('100%')
		expect((container.querySelector('.ant-table-body table') as HTMLElement).style.width).toBe('900px')
		expect(container.querySelector('.ant-table-header')).not.toBeNull()

		rerender(<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} />)
		expect(container.querySelector('.crud-kit-table-auto-height')).toBeNull()
		expect(container.querySelector('.ant-table-body')).toBeNull()
	})

	it.each([240, '50vh'])('显式 scroll.y=%s 优先于 autoHeight', y => {
		const { container } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				autoHeight
				scroll={{ y }}
				pagination={false}
			/>
		)
		expect(container.querySelector('.crud-kit-table-auto-height')).toBeNull()
		expect((container.querySelector('.ant-table-body') as HTMLElement).style.maxHeight).toBe(
			typeof y === 'number' ? `${y}px` : y
		)
	})

	it('virtual 不注入百分比 scroll.y，保留原有虚拟滚动行为', () => {
		const { container } = render(
			<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} autoHeight virtual pagination={false} />
		)
		expect(container.querySelector('.crud-kit-table-auto-height')).toBeNull()
		expect(container.querySelector('.ant-table-body')).toBeNull()
	})

	it('自适应示例每页十条，第二页显示剩余数据', () => {
		const { AutoHeight } = composeStories(stories)
		const { container } = render(<AutoHeight />)
		expect(container.querySelector('.crud-kit-table-auto-height')).not.toBeNull()
		expect(container.querySelectorAll('.ant-table-tbody > tr[data-row-key]')).toHaveLength(10)
		fireEvent.click(screen.getByTitle('2').querySelector('a') as Element)
		expect(container.querySelectorAll('.ant-table-tbody > tr[data-row-key]')).toHaveLength(2)
		expect(screen.getByRole('cell', { name: '示例用户12' })).toBeTruthy()
	})

	it('操作列按行触发 onClick 且不冒泡到行点击', () => {
		const onClick = vi.fn()
		const rowClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={false}
				onRow={() => ({ onClick: rowClick })}
				actions={[{ title: '编辑', onClick }]}
			/>
		)
		expect(screen.getByRole('columnheader', { name: '操作' })).toBeTruthy()
		fireEvent.click(screen.getAllByRole('button', { name: '编辑' })[0])
		expect(onClick).toHaveBeenCalledWith(dataSource[0])
		expect(rowClick).not.toHaveBeenCalled()
	})

	it('hidden/disabled/title 函数按行求值', () => {
		const actions: TableAction<User>[] = [
			{ title: record => `编辑${record.name}`, hidden: record => record.id === 7, onClick: vi.fn() },
			{ title: '删除', disabled: record => record.id === 7, onClick: vi.fn() }
		]
		render(
			<DataTable<User> rowKey='id' columns={columns} dataSource={dataSource} pagination={false} actions={actions} />
		)
		expect(screen.queryByRole('button', { name: '编辑示例用户' })).toBeNull()
		expect(screen.getByRole('button', { name: '编辑其他用户' })).toBeTruthy()
		const deletes = screen.getAllByRole('button', { name: '删除' }) as HTMLButtonElement[]
		expect(deletes[0].disabled).toBe(true)
		expect(deletes[1].disabled).toBe(false)
	})

	it('loading 支持布尔与按行函数，只显示加载动画并保留按钮名称', () => {
		const onClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={dataSource}
				pagination={false}
				actions={[
					{ title: '操作一', loading: record => record.id === 7, onClick },
					{ title: '操作二', icon: <EditOutlined />, loading: true, onClick }
				]}
			/>
		)
		const [loadingButton, idleButton] = screen.getAllByRole('button', { name: '操作一' })
		const [iconButton] = screen.getAllByRole('button', { name: '操作二' })
		expect(loadingButton.getAttribute('aria-busy')).toBe('true')
		expect(loadingButton.querySelector('.ant-btn-loading-icon')).not.toBeNull()
		expect(getComputedStyle(within(loadingButton).getByText('操作一')).opacity).toBe('0')
		expect(idleButton.classList.contains('ant-btn-loading')).toBe(false)
		expect(iconButton.querySelector('.ant-btn-loading-icon')).not.toBeNull()
		expect(iconButton.querySelector<HTMLElement>('.anticon-edit')?.parentElement?.style.opacity).toBe('0')
		fireEvent.click(loadingButton)
		fireEvent.click(iconButton)
		expect(onClick).not.toHaveBeenCalled()
	})

	it('emptyAction 在行内操作全部隐藏时渲染占位，有可见操作时不渲染', () => {
		const { rerender } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[{ title: '编辑', hidden: () => true, onClick: vi.fn() }]}
				emptyAction={<span>无可用操作</span>}
			/>
		)
		expect(screen.getByText('无可用操作')).toBeTruthy()
		expect(screen.queryByRole('button', { name: '编辑' })).toBeNull()
		rerender(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[{ title: '编辑', onClick: vi.fn() }]}
				emptyAction={<span>无可用操作</span>}
			/>
		)
		expect(screen.queryByText('无可用操作')).toBeNull()
		expect(screen.getByRole('button', { name: '编辑' })).toBeTruthy()
	})

	it('confirm 先弹确认，确认后才触发 onClick，取消不触发', async () => {
		const onClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[{ title: '删除', confirm: true, onClick }]}
			/>
		)
		fireEvent.click(screen.getByRole('button', { name: '删除' }))
		await screen.findByText('确认删除？')
		expect(onClick).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(onClick).toHaveBeenCalledWith(dataSource[0]))

		fireEvent.click(screen.getByRole('button', { name: '删除' }))
		await screen.findByText('确认删除？')
		fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
		// jsdom 不走完 leave 动画，断言进入关闭动画且 onClick 未被触发
		await waitFor(() =>
			expect(screen.getByText('确认删除？').closest('.ant-popover')?.className).toContain('ant-zoom-big-leave')
		)
		expect(onClick).toHaveBeenCalledTimes(1)
	})

	it('danger 操作使用危险样式，确认框展示说明与自定义确认文案', async () => {
		const onClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[
					{
						title: '退订',
						danger: true,
						confirm: true,
						confirmText: '确认退订该订阅？',
						confirmDescription: '退订是终态，不可撤销。',
						okText: '退订',
						onClick
					}
				]}
			/>
		)
		const trigger = screen.getByRole('button', { name: '退订' })
		expect(trigger.className).toContain('ant-btn-dangerous')
		fireEvent.click(trigger)
		const title = await screen.findByText('确认退订该订阅？')
		expect(screen.getByText('退订是终态，不可撤销。')).toBeTruthy()
		const popover = title.closest('.ant-popover')
		expect(popover).toBeTruthy()
		fireEvent.click(within(popover as HTMLElement).getByRole('button', { name: '退订' }))
		await waitFor(() => expect(onClick).toHaveBeenCalledWith(dataSource[0]))
	})

	it('确认框打开后进入 loading 会禁用确认，结束后可继续确认', async () => {
		const onClick = vi.fn()
		const table = (loading: boolean) => (
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[{ title: '执行操作', confirm: true, loading, onClick }]}
			/>
		)
		const { rerender } = render(table(false))
		fireEvent.click(screen.getByRole('button', { name: '执行操作' }))
		const confirmButton = (await screen.findByRole('button', { name: /确\s*认/ })) as HTMLButtonElement
		rerender(table(true))
		expect(confirmButton.disabled).toBe(true)
		fireEvent.click(confirmButton)
		expect(onClick).not.toHaveBeenCalled()
		rerender(table(false))
		expect(confirmButton.disabled).toBe(false)
		fireEvent.click(confirmButton)
		expect(onClick).toHaveBeenCalledExactlyOnceWith(dataSource[0])
	})

	it('maxAction 超出部分收进“更多”菜单，actionFixed 右固定，actionColumn 覆盖列配置', () => {
		const actions: TableAction<User>[] = ['一', '二', '三'].map(title => ({ title, onClick: vi.fn() }))
		const { container } = render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={actions}
				maxAction={2}
				actionFixed
				actionColumn={{ title: '管理', width: 180 }}
				scroll={{ x: 900 }}
			/>
		)
		expect(screen.getByRole('button', { name: '一' })).toBeTruthy()
		expect(screen.getByRole('button', { name: '二' })).toBeTruthy()
		expect(screen.queryByRole('button', { name: '三' })).toBeNull()
		const moreButton = screen.getByRole('button', { name: '更多操作' })
		expect(moreButton.querySelector('.anticon-ellipsis')).not.toBeNull()
		expect(moreButton.textContent).toBe('')
		// antd 6 固定列用逻辑属性类名 fix-end（旧版 fix-right）
		expect(container.querySelector('th.ant-table-cell-fix-end')?.textContent).toBe('管理')
		expect(container.querySelector<HTMLElement>('colgroup col:last-child')?.style.width).toBe('180px')
	})

	it('“更多”菜单保留禁用、加载与确认语义，点击不冒泡到行', async () => {
		const plain = vi.fn()
		const confirmed = vi.fn()
		const rowClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				onRow={() => ({ onClick: rowClick })}
				maxAction={1}
				actions={[
					{ title: '编辑', onClick: vi.fn() },
					{ title: '归档', onClick: plain },
					{ title: '停用', disabled: () => true, onClick: vi.fn() },
					{ title: '同步', loading: true, onClick: vi.fn() },
					{ title: '删除', confirm: true, onClick: confirmed }
				]}
			/>
		)
		fireEvent.mouseEnter(screen.getByRole('button', { name: '更多操作' }))
		const item = (name: string) => screen.getByRole('menuitem', { name })
		await waitFor(() => expect(item('归档')).toBeTruthy())
		expect(item('停用').getAttribute('aria-disabled')).toBe('true')
		expect(item('同步').getAttribute('aria-disabled')).toBe('true')
		fireEvent.click(item('归档'))
		expect(plain).toHaveBeenCalledExactlyOnceWith(dataSource[0])
		fireEvent.click(item('删除'))
		const dialog = await screen.findByRole('dialog', { name: '确认删除？' })
		expect(confirmed).not.toHaveBeenCalled()
		fireEvent.click(within(dialog).getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(confirmed).toHaveBeenCalledExactlyOnceWith(dataSource[0]))
		expect(rowClick).not.toHaveBeenCalled()
	})

	it('操作折叠示例从“更多”菜单执行操作，操作列使用自定义标题', async () => {
		render(<MoreActions />)
		expect(screen.getByRole('columnheader', { name: '管理' })).toBeTruthy()
		fireEvent.mouseEnter(screen.getAllByRole('button', { name: '更多操作' })[0])
		const firstAction = await screen.findByRole('menuitem', { name: '操作一' })
		expect(screen.getByRole('menuitem', { name: '操作二' })).toBeTruthy()
		expect(screen.getByRole('menuitem', { name: '操作三' })).toBeTruthy()
		fireEvent.click(firstAction)
		expect(screen.getByRole('region', { name: '操作记录' }).textContent).toBe('操作一：示例用户一')
	})

	it('图标模式渲染 icon 与 Tooltip，aria-label 用 title 补无障碍名字', async () => {
		const onClick = vi.fn()
		render(
			<DataTable<User>
				rowKey='id'
				columns={columns}
				dataSource={[dataSource[0]]}
				pagination={false}
				actions={[{ title: '编辑', icon: <EditOutlined />, onClick }]}
			/>
		)
		const button = screen.getByRole('button', { name: '编辑' })
		expect(button.querySelector('.anticon-edit')).not.toBeNull()
		expect(button.textContent).toBe('')
		// Tooltip 触发器是 icon span：mouseenter 不冒泡，mouseover 的 enter 模拟只到目标及其祖先，必须直接悬停 span
		fireEvent.mouseOver(button.querySelector('.anticon-edit') as Element)
		expect((await screen.findByRole('tooltip')).textContent).toContain('编辑')
		fireEvent.click(button)
		expect(onClick).toHaveBeenCalledWith(dataSource[0])
	})

	it('行操作加载示例中，各行独立加载，退场的动画不占宽', () => {
		vi.useFakeTimers()
		try {
			render(<ActionLoading />)
			const [first, second] = screen.getAllByRole('button', { name: '执行操作' })
			const isLoading = (button: HTMLElement) => button.classList.contains('ant-btn-loading')
			fireEvent.click(first)
			expect([isLoading(first), isLoading(second)]).toEqual([true, false])
			act(() => vi.advanceTimersByTime(500))
			fireEvent.click(second)
			expect([isLoading(first), isLoading(second)]).toEqual([true, true])
			act(() => vi.advanceTimersByTime(1000))
			expect([isLoading(first), isLoading(second)]).toEqual([false, true])
			const leavingIcon = first.querySelector<HTMLElement>('.ant-btn-loading-icon')
			expect(leavingIcon?.style.position).toBe('absolute')
			act(() => vi.advanceTimersByTime(500))
			expect(isLoading(second)).toBe(false)
		} finally {
			vi.useRealTimers()
		}
	})

	it('示例操作栏记录编辑与确认删除，文档源码不展开运行时实例', async () => {
		render(<ActionTable />)
		fireEvent.click(screen.getAllByRole('button', { name: '编辑' })[0])
		const log = await screen.findByRole('region', { name: '操作记录' })
		expect(log.textContent).toBe('编辑：示例用户一')

		fireEvent.click(screen.getAllByRole('button', { name: '删除' })[1])
		await screen.findByText('确认删除？')
		fireEvent.click(screen.getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(log.textContent).toBe('删除：示例用户二'))
		const stopButton = screen.getAllByRole('button', { name: '停用' })[1] as HTMLButtonElement
		expect(stopButton.disabled).toBe(true)
		// 停用用自定义 SVG 注入，证明 icon 不绑定 antd 图标体系
		expect(stopButton.querySelector('svg')).not.toBeNull()
		expect(stopButton.querySelector('.anticon')).toBeNull()

		const source = ActionTable.parameters.docs.source
		expect(source.type).toBe('code')
		const code: string = source.code
		expect(code).toContain("import { DataTable } from 'antd-crud-kit'")
		expect(code).toContain("import 'antd-crud-kit/style.css'")
		expect(code).toContain('confirm: true')
		expect(code).not.toMatch(/__INTERNAL__|getInternalHooks|\.\.\.args|@storybook/)
	})
})
