import { composeStories } from '@storybook/react-vite'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { FormInstance } from 'antd'
import { Form, Input } from 'antd'
import { describe, expect, it, vi } from 'vitest'
import type { ModalFormProps } from '../index'
import { ModalForm } from '../index'
import * as stories from './ModalForm.stories'

const { Basic: AccountModal, WithFormProps } = composeStories(stories)

const fields: ModalFormProps['fields'] = [
	{ name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] }
]

let harnessForm: FormInstance | undefined

function ResetHarness({ open, values }: { open: boolean; values?: Record<string, unknown> }) {
	const [form] = Form.useForm()
	harnessForm = form
	return <ModalForm open={open} form={form} fields={fields} values={values} />
}

function SubmitHarness({ onOk }: Pick<ModalFormProps, 'onOk'>) {
	const [form] = Form.useForm()
	harnessForm = form
	return (
		<ModalForm open form={form} fields={fields} onOk={onOk}>
			<button type='submit'>自定义保存</button>
		</ModalForm>
	)
}

describe('ModalForm 表单弹窗', () => {
	it.each([{}, { forceRender: true }, { destroyOnHidden: true }])(
		'首次关闭后打开，延迟挂载不丢失本次回填 %j',
		async modal => {
			const { rerender } = render(<ModalForm<Record<string, unknown>> {...modal} open={false} fields={fields} />)
			rerender(<ModalForm<Record<string, unknown>> {...modal} open fields={fields} values={{ nickname: '延迟挂载' }} />)
			await waitFor(() => expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('延迟挂载'))
		}
	)
	it.each([{}, { forceRender: true }, { destroyOnHidden: true }])(
		'回填只在打开时执行，重开清理旧记录且恢复新建默认值 %j',
		async modal => {
			const props = {
				...modal,
				fields: [...fields, { name: 'bio', label: '简介', widget: 'Input' } as const],
				initialValues: { nickname: '默认昵称' }
			}
			const { rerender } = render(
				<ModalForm<Record<string, unknown>> {...props} open values={{ nickname: '记录甲', bio: '旧简介' }} />
			)
			await waitFor(() => expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('记录甲'))
			fireEvent.change(screen.getByLabelText('昵称'), { target: { value: '未保存草稿' } })
			rerender(<ModalForm<Record<string, unknown>> {...props} open values={{ nickname: '记录甲', bio: '旧简介' }} />)
			expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('未保存草稿')
			rerender(<ModalForm<Record<string, unknown>> {...props} open values={{ nickname: '异步到达' }} />)
			expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('未保存草稿')
			rerender(<ModalForm<Record<string, unknown>> {...props} open={false} />)
			await waitFor(() =>
				expect((screen.queryByLabelText('昵称') as HTMLInputElement | null)?.value ?? '默认昵称').toBe('默认昵称')
			)
			rerender(<ModalForm<Record<string, unknown>> {...props} open values={{ nickname: '记录乙' }} />)
			await waitFor(() => expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('记录乙'))
			expect((screen.getByLabelText('简介') as HTMLInputElement).value).toBe('')
			rerender(<ModalForm<Record<string, unknown>> {...props} open={false} />)
			rerender(<ModalForm<Record<string, unknown>> {...props} open />)
			await waitFor(() => expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe('默认昵称'))
		}
	)

	it('外部 form.submit 与表单提交按钮都调用同一保存入口，异步值显式回填', async () => {
		const onOk = vi.fn()
		render(<SubmitHarness onOk={onOk} />)
		await act(async () => harnessForm?.submit())
		expect(onOk).not.toHaveBeenCalled()
		await act(async () => harnessForm?.setFieldsValue({ nickname: '显式回填' }))
		await act(async () => harnessForm?.submit())
		await waitFor(() => expect(onOk).toHaveBeenCalledOnce())
		expect(onOk).toHaveBeenLastCalledWith({ nickname: '显式回填' })
		fireEvent.click(screen.getByRole('button', { name: '自定义保存' }))
		await waitFor(() => expect(onOk).toHaveBeenCalledTimes(2))
	})

	it('透传 Flex 布局、直接组件及内置密码生成，回填与保存不变', async () => {
		const onOk = vi.fn()
		render(
			<ModalForm<{ nickname: string; password?: string }>
				open
				display='flex'
				values={{ nickname: '回填名' }}
				okText='保存'
				fields={[
					{ name: 'nickname', label: '昵称', widget: Input },
					{ name: 'password', label: '生成密码', widget: 'PasswordInput', widgetProps: { length: 12 } }
				]}
				onOk={onOk}
			/>
		)
		const dialog = screen.getByRole('dialog')
		expect(dialog.querySelector('.crud-kit-form-fields-flex')).not.toBeNull()
		await waitFor(() =>
			expect((screen.getByRole('textbox', { name: '昵称' }) as HTMLInputElement).value).toBe('回填名')
		)
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		const password = (screen.getByLabelText('生成密码') as HTMLInputElement).value
		expect(password).toHaveLength(12)
		expect(onOk).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await waitFor(() => expect(onOk).toHaveBeenCalledWith({ nickname: '回填名', password }))
	})
	it('校验失败阻断提交，通过后 onOk 收到字段值', async () => {
		const onOk = vi.fn()
		render(<ModalForm open fields={fields} okText='保存' onOk={onOk} />)
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await screen.findByText('请输入昵称')
		expect(onOk).not.toHaveBeenCalled()

		fireEvent.change(screen.getByRole('textbox', { name: '昵称' }), { target: { value: 'demo' } })
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await waitFor(() => expect(onOk).toHaveBeenCalledWith({ nickname: 'demo' }))
	})

	it('formProps 只传给表单：联动、校验失败回调、requiredMark 与 className 不落到 Modal', async () => {
		const onValuesChange = vi.fn()
		const onFinishFailed = vi.fn()
		const onOk = vi.fn()
		render(
			<ModalForm
				open
				className='modal-only'
				fields={fields}
				okText='保存'
				onOk={onOk}
				formProps={{ className: 'form-only', requiredMark: false, onValuesChange, onFinishFailed }}
			/>
		)
		const dialog = screen.getByRole('dialog')
		const form = dialog.querySelector('form') as HTMLFormElement
		expect(form.classList.contains('form-only')).toBe(true)
		expect(form.classList.contains('crud-kit-form')).toBe(true)
		expect(form.classList.contains('modal-only')).toBe(false)
		expect(document.querySelector('.modal-only .form-only')).not.toBeNull()
		expect(form.querySelector('.ant-form-item-required-mark-hidden')).not.toBeNull()

		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await waitFor(() => expect(onFinishFailed).toHaveBeenCalledOnce())
		expect(onOk).not.toHaveBeenCalled()
		fireEvent.change(screen.getByLabelText('昵称'), { target: { value: 'demo' } })
		expect(onValuesChange).toHaveBeenLastCalledWith({ nickname: 'demo' }, { nickname: 'demo' })
	})

	it('formProps 示例标注可选字段，onValuesChange 实时更新预览', async () => {
		render(<WithFormProps />)
		fireEvent.click(screen.getByRole('button', { name: '打开弹窗' }))
		const nickname = await screen.findByRole('textbox', { name: '昵称' })
		expect(screen.getByText('实时预览：（未填写昵称）')).toBeTruthy()
		expect(document.querySelector('.ant-form-item-optional')).not.toBeNull()
		fireEvent.change(nickname, { target: { value: 'demo' } })
		expect(screen.getByText('实时预览：demo')).toBeTruthy()
	})

	it('打开时回填 values，关闭后重置字段', async () => {
		const { rerender } = render(<ResetHarness open values={{ nickname: '旧值' }} />)
		await waitFor(() => expect(harnessForm?.getFieldValue('nickname')).toBe('旧值'))

		rerender(<ResetHarness open={false} values={{ nickname: '旧值' }} />)
		await waitFor(() => expect(harnessForm?.getFieldValue('nickname')).toBeUndefined())

		rerender(<ResetHarness open />)
		expect(harnessForm?.getFieldValue('nickname')).toBeUndefined()
	})

	it('示例编辑打开回填，保存输出提交结果', async () => {
		render(<AccountModal />)
		fireEvent.click(screen.getByRole('button', { name: '编辑账号' }))
		const nickname = await screen.findByRole('textbox', { name: '昵称' })
		await waitFor(() => expect((nickname as HTMLInputElement).value).toBe('demo'))
		expect((screen.getByLabelText('个人简介') as HTMLInputElement).value).toBe('这是一段示例简介。')

		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		const result = await screen.findByRole('region', { name: '提交结果' })
		expect(JSON.parse(result.textContent ?? '')).toMatchObject({
			nickname: 'demo',
			name: '示例用户',
			bio: '这是一段示例简介。'
		})
	})

	it('示例新建失败保留草稿，取消重开清理后可以保存', async () => {
		render(<AccountModal />)
		fireEvent.click(screen.getByRole('button', { name: '新建账号' }))
		const nickname = await screen.findByRole('textbox', { name: '昵称' })
		expect((nickname as HTMLInputElement).value).toBe('')
		fireEvent.change(nickname, { target: { value: 'fail' } })
		fireEvent.change(screen.getByRole('textbox', { name: '姓名' }), { target: { value: '未保存用户' } })
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await screen.findByText('模拟保存失败，请修改昵称后重试')
		expect((screen.getByLabelText('姓名') as HTMLInputElement).value).toBe('未保存用户')
		fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
		fireEvent.click(screen.getByRole('button', { name: '新建账号' }))
		await waitFor(() => expect((screen.getByLabelText('昵称') as HTMLInputElement).value).toBe(''))
		expect(screen.queryByText('模拟保存失败，请修改昵称后重试')).toBeNull()
		fireEvent.change(screen.getByLabelText('昵称'), { target: { value: 'new' } })
		fireEvent.change(screen.getByLabelText('姓名'), { target: { value: '新用户' } })
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		const result = await screen.findByRole('region', { name: '提交结果' })
		expect(JSON.parse(result.textContent ?? '')).toMatchObject({
			nickname: 'new',
			name: '新用户'
		})
	})

	it('文档使用完整静态用法源码，不展开运行时表单实例', () => {
		const source = AccountModal.parameters.docs.source
		expect(source.type).toBe('code')
		const code: string = source.code
		expect(code).toContain("import { ModalForm } from 'antd-crud-kit'")
		expect(code).toContain("import 'antd-crud-kit/style.css'")
		expect(code).toContain('values={values}')
		for (const field of stories.Basic.args?.fields ?? []) {
			expect(code).toContain(`name: '${field.name}'`)
		}
		expect(code).not.toMatch(/__INTERNAL__|getInternalHooks|form=\{\{|\.\.\.args|@storybook/)
	})
})
