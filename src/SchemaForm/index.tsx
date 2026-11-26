import { Form } from 'antd'
import type { WidgetRegistry } from '../FormFields'
import { FormFields } from '../FormFields'
import type { SchemaFormProps } from './types'

export type { SchemaFormProps } from './types'

export function SchemaForm<Values = Record<string, unknown>, Custom extends WidgetRegistry = Record<never, never>>({
	fields = [],
	actions,
	widgets,
	columns = 2,
	columnGap = 16,
	display = 'grid',
	labelWidth,
	labelCol,
	layout,
	className,
	children,
	...props
}: SchemaFormProps<Values, Custom>) {
	// label 字数不同会让控件起点错位：horizontal 默认按最宽 label 统一宽度（CJK 1em 其余 0.7em），20px 留给冒号与必填星号
	let labelUnits = 0
	if (labelWidth === undefined && !labelCol && layout !== 'vertical') {
		for (const field of fields) {
			if (typeof field.label !== 'string') continue
			let units = 0
			for (const ch of field.label) units += (ch.codePointAt(0) ?? 0) > 0x2e80 ? 1 : 0.7
			labelUnits = Math.max(labelUnits, units)
		}
	}
	// 0 0 前缀禁止收缩，窄容器下 label 不换行不压缩，与 antd 解析 px 的行为一致
	const autoLabelCol = labelUnits > 0 ? { flex: `0 0 calc(${Math.ceil(labelUnits * 10) / 10}em + 20px)` } : undefined

	return (
		<Form<Values>
			{...props}
			layout={layout}
			labelCol={
				labelCol ?? (labelWidth !== undefined && layout !== 'vertical' ? { flex: `${labelWidth}px` } : autoLabelCol)
			}
			className={className ? `crud-kit-form ${className}` : 'crud-kit-form'}
		>
			<FormFields<Values, Custom>
				fields={fields}
				widgets={widgets}
				columns={columns}
				columnGap={columnGap}
				display={display}
			>
				{actions}
			</FormFields>
			{children}
		</Form>
	)
}
