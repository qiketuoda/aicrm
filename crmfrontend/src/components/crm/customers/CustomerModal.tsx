import React from 'react';
import { Modal } from 'antd';
import CustomerForm from '../../../pages/crm/customers/CustomerForm';
import {CustomerModalProps} from '@/types'



const CustomerModal: React.FC<CustomerModalProps> = ({
  visible,
  onCancel,
  onOk,
  type,
  title
}) => {
  return (
    <Modal
      title={title}
      visible={visible}
      onCancel={onCancel}
      footer={null}
      width={800}
      destroyOnClose
    >
      <CustomerForm 
        type={type} 
        onSuccess={onOk}
        onCancel={onCancel}
      />
    </Modal>
  );
};

export default CustomerModal;