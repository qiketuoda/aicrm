import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Descriptions,
  Button,
  Space,
  Tag,
  Spin,
  Modal 
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { projectAnalysisService } from '../../../services/projectAnalysisService';
import { opportunityService } from '../../../services/opportunityService';
import { customerService } from '../../../services/customerService';
import { contactService } from '../../../services/contactService';
import ContactDetail from '../../../pages/crm/contacts/ContactDetail';
import OpportunityDetail from '../../../pages/crm/opportunities/OpportunityDetail';
import CustomerDetail from '../../../pages/crm/customers/CustomerDetail';
import styles from './index.module.css';



interface ProjectGroupDetailProps {
  projectCategory?: string;
}

interface ProjectAnalysisItem {
  project_category: string;
  customer_group: Array<{ id: number; name: string }>;
  contact_group: Array<{ id: number; name: string }>;
  project_created_time: string[];
  opportunity_count: number;
  customer_count: number;
  contact_count: number;
  opportunity_group?: Array<{ id: number; name: string }>; // 可选的商机组
}

const ProjectGroupDetail: React.FC<ProjectGroupDetailProps> = ({ projectCategory: propProjectCategory }) => {
  const { category } = useParams<{ category?: string }>();
  const navigate = useNavigate();
  const [detailData, setDetailData] = useState<ProjectAnalysisItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  // 添加模态框相关状态
  const [showContactModal, setShowContactModal] = useState(false);
  const [showOpportunityModal, setShowOpportunityModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false); // 新增：客户模态框状态
  const [currentContactId, setCurrentContactId] = useState<number | null>(null);
  const [currentOpportunityId, setCurrentOpportunityId] = useState<number | null>(null);
  const [currentCustomerId, setCurrentCustomerId] = useState<number | null>(null);

  // 使用传入的属性或URL参数作为项目类别
  const projectCategory = propProjectCategory || category;

  // 获取项目组详细信息
  const fetchProjectGroupDetail = async () => {
    if (!projectCategory) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // 根据项目类别获取详细数据
      const params = { projectCategory };
      const result = await projectAnalysisService.getProjectAnalysis(params);
      
      // 找到匹配的项目组数据
      const matchedData = result.find(item => item.project_category === projectCategory);
      
      // 如果有匹配的数据，直接设置
      if (matchedData) {
        // 先设置基础数据
        setDetailData({
          project_category: matchedData.project_category,
          customer_group: [],
          contact_group: [],
          project_created_time: matchedData.project_created_time,
          opportunity_count: matchedData.opportunity_count,
          customer_count: matchedData.customer_count,
          contact_count: matchedData.contact_count,
          opportunity_group: []
        });
        
        // 然后获取商机列表（这里需要根据项目类别获取相关商机）
        // 获取所有商机
        const opportunities = await opportunityService.getOpportunities();
        
        // 根据项目类别筛选商机
        const filteredOpportunities = opportunities.filter(opportunity => 
          opportunity.projectCategory === projectCategory
        );
        
        // 获取客户和联系人的详细信息
        const customerPromises = matchedData.customer_group?.map(customerId => 
          customerService.getCustomer(customerId)
        ) || [];
        
        const contactPromises = matchedData.contact_group?.map(contactId => 
          contactService.getContact(contactId)
        ) || [];
        
        // 并行获取所有客户和联系人信息
        const [customers, contacts] = await Promise.all([
          Promise.all(customerPromises),
          Promise.all(contactPromises)
        ]);
        
        // 更新状态以包含客户、联系人和商机列表
        setDetailData(prev => ({
          ...prev!,
          customer_group: customers.map(c => ({ id: c.id, name: c.customerName })),
          contact_group: contacts.map(c => ({ id: c.id, name: c.name })),
          opportunity_group: filteredOpportunities.map(o => ({ id: o.id, name: o.opportunityName }))
        }));
      } else {
        setDetailData(null);
      }
    } catch (error) {
      console.error('获取项目组详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectGroupDetail();
  }, [projectCategory]);

  // 返回列表
  const handleBackToList = () => {
    navigate(-1);
  };

  // 修改联系人列表的点击事件
  const handleContactClick = (contactId: number) => {
    setCurrentContactId(contactId);
    setShowContactModal(true);
  };
  
  // 修改商机列表的点击事件
  const handleOpportunityClick = (opportunityId: number) => {
    setCurrentOpportunityId(opportunityId);
    setShowOpportunityModal(true);
  };

  // 新增：客户列表的点击事件
  const handleCustomerClick = (customerId: number) => {
    setCurrentCustomerId(customerId);
    setShowCustomerModal(true);
  };

  // 关闭模态框的函数
  const handleModalClose = () => {
    setShowContactModal(false);
    setShowOpportunityModal(false);
    setShowCustomerModal(false); // 新增：关闭客户模态框
    setCurrentContactId(null);
    setCurrentOpportunityId(null);
    setCurrentCustomerId(null); // 新增：重置客户ID
  };

  // 如果没有指定项目类别，则显示提示信息
  if (!projectCategory) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '50px 0' }}>
          <h2>未指定项目类别</h2>
          <p>请从项目分析页面进入具体的项目类别详情</p>
          <Button type="primary" onClick={handleBackToList}>
            返回项目分析列表
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className={styles['project-group-detail-page']}>
      <Card>
        <div style={{ marginBottom: '16px' }}>
          <Space>
            <Button 
              icon={<ArrowLeftOutlined />} 
              onClick={handleBackToList}
            >
              返回列表
            </Button>
            <h2>项目类别: {projectCategory}</h2>
          </Space>
        </div>

        <Spin spinning={loading}>
          {detailData ? (
            <>
              <Descriptions 
                title="项目组基本信息" 
                bordered 
                column={2}
                style={{ marginBottom: '24px' }}
              >
                <Descriptions.Item label="项目类别">{detailData.project_category}</Descriptions.Item>
                <Descriptions.Item label="项目数量">
                  <Tag color="blue">{detailData.opportunity_count} 个项目</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="客户数量">
                  <Tag color="green">{detailData.customer_count} 个客户</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="联系人数量">
                  <Tag color="orange">{detailData.contact_count} 个联系人</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="项目创建时间" span={2}>
                  {detailData.project_created_time.join(', ')}
                </Descriptions.Item>
              </Descriptions>


            {/* 商机列表 */}
              <Card 
                title="商机列表" 
              >
                {detailData?.opportunity_group && detailData.opportunity_group.length > 0 ? (
                  <div>
                    {detailData.opportunity_group.map((opportunity, index) => (
                      <Tag key={index} color="default">
                        <a href="#" onClick={(e) => {
                          e.preventDefault();
                          handleOpportunityClick(opportunity.id); // 使用模态框打开项目详情
                        }}>{opportunity.name}</a>
                      </Tag>
                    ))}
                  </div>
                ) : (
                  <p>暂无商机数据</p>
                )}
              </Card>

              
              {/* 客户列表 */}
              <Card 
                title="客户列表" 
                style={{ marginBottom: '24px' }}
              >
                {detailData.customer_group && detailData.customer_group.length > 0 ? (
                  <div>
                    {detailData.customer_group.map((customer, index) => (
                      <Tag key={index} color="default">
                        <a href="#" onClick={(e) => {
                          e.preventDefault();
                          handleCustomerClick(customer.id); // 使用模态框打开客户详情
                        }}>{customer.name}</a>
                      </Tag>
                    ))}
                  </div>
                ) : (
                  <p>暂无客户数据</p>
                )}
              </Card>

              {/* 联系人列表 */}
              <Card 
                title="联系人列表" 
                style={{ marginBottom: '24px' }}
              >
                {detailData.contact_group && detailData.contact_group.length > 0 ? (
                  <div>
                    {detailData.contact_group.map((contact, index) => (
                      <Tag key={index} color="default">
                        <a href="#" onClick={(e) => {
                          e.preventDefault();
                          handleContactClick(contact.id); // 使用模态框打开联系人详情
                        }}>{contact.name}</a>
                      </Tag>
                    ))}
                  </div>
                ) : (
                  <p>暂无联系人数据</p>
                )}
              </Card>

              
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <p>未找到项目类别 "{projectCategory}" 的相关信息</p>
              <Button type="primary" onClick={handleBackToList}>
                返回列表
              </Button>
            </div>
          )}
        </Spin>
      </Card>

      {/* 联系人详情模态框 */}
      <Modal
        open={showContactModal}
        onCancel={handleModalClose}
        footer={null}
        width={800}
        destroyOnClose
        centered
      >
        {currentContactId && (
          <ContactDetail 
            contactId={currentContactId} 
            mode="view" 
            onClose={handleModalClose}
          />
        )}
      </Modal>
      
      {/* 商机详情模态框 */}
      <Modal
        open={showOpportunityModal}
        onCancel={handleModalClose}
        footer={null}
        width={800}
        destroyOnClose
        centered
      >
        {currentOpportunityId && (
          <OpportunityDetail 
            opportunityId={currentOpportunityId} 
            mode="view" 
            onClose={handleModalClose}
          />
        )}
      </Modal>

      {/* 客户详情模态框 */}
      <Modal
        open={showCustomerModal}
        onCancel={handleModalClose}
        footer={null}
        width={800}
        destroyOnClose
        centered
      >
        {currentCustomerId && (
          <CustomerDetail 
            customerId={currentCustomerId} 
            mode="view" 
            onClose={handleModalClose}
          />
        )}
      </Modal>
    </div>
  );
};

export default ProjectGroupDetail;