import { Button, Form, Space } from 'antd'
import { useState } from 'react'
import type { WidgetRegistry } from '../FormFields'
import type { SchemaFormProps } from '../SchemaForm'
import { SchemaForm } from '../SchemaForm'

export type SearchFormProps<
	Values = Record<string, unknown>,
	Custom extends WidgetRegistry = Record<never, never>
> = Omit<SchemaFormProps<Values, Custom>, 'onFinish' | 'actions'> & {
	loading?: boolean
	searchText?: string
	resetText?: string
	onSearch?: (values: Values) => void
	onReset?: () => void
}

export function SearchForm<Values = Record<string, unknown>, Custom extends WidgetRegistry = Record<never, never>>({
	fields = [],
	columns = 4,
	display = 'grid',
	variant = 'filled',
	loading,
	searchText = '搜索',
	resetText = '重置',
	onSearch,
	onReset,
	onFinishFailed,
	form,
	className,
	children,
	...props
}: SearchFormProps<Values, Custom>) {
	const [innerForm] = Form.useForm<Values>()
	const resultForm = form ?? innerForm
	const [fold, setFold] = useState(true)
	const foldable = display === 'grid' && fields.length > columns - 1

	return (
		<SchemaForm<Values, Custom>
			{...props}
			form={resultForm}
			variant={variant}
			columns={columns}
			display={display}
			className={className ? `crud-kit-search ${className}` : 'crud-kit-search'}
			fields={fields.map((field, index) =>
				Object.assign({}, field, {
					hidden: field.hidden || (fold && foldable && index >= columns - 1)
				})
			)}
			onFinish={values => onSearch?.(values)}
			onFinishFailed={info => {
				if (
					fold &&
					foldable &&
					info.errorFields.some(error =>
						fields
							.slice(columns - 1)
							.some(
								field =>
									JSON.stringify(Array.isArray(field.name) ? field.name : [field.name]) === JSON.stringify(error.name)
							)
					)
				)
					setFold(false)
				onFinishFailed?.(info)
			}}
			actions={
				<div className='crud-kit-search-actions'>
					<Space>
						<Button type='primary' htmlType='submit' loading={loading} autoInsertSpace={false}>
							{searchText}
						</Button>
						<Button
							htmlType='button'
							autoInsertSpace={false}
							onClick={() => {
								resultForm.resetFields()
								onReset?.()
							}}
						>
							{resetText}
						</Button>
						{foldable && (
							<Button
								type='link'
								autoInsertSpace={false}
								className='crud-kit-search-fold'
								onClick={() => setFold(value => !value)}
							>
								{fold ? '展开' : '收起'}
								<i className={fold ? 'crud-kit-search-arrow' : 'crud-kit-search-arrow crud-kit-search-arrow-up'} />
							</Button>
						)}
					</Space>
				</div>
			}
		>
			{children}
		</SchemaForm>
	)
}
