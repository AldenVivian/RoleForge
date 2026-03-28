"""Seed the jobs table with sample Indian job listings for testing.

Usage:
    cd backend
    python scripts/seed_jobs.py
"""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.db.supabase import get_service_client
from app.services.company_normalizer import normalize

SAMPLE_JOBS = [
    {
        "title": "Senior Frontend Developer",
        "company_name": "Google India",
        "location": "Bangalore",
        "is_remote": False,
        "salary_min_lpa": 35,
        "salary_max_lpa": 55,
        "description": "Join Google's India engineering team to build next-generation web applications using React and TypeScript. You'll work on products used by millions of users across India and globally.\n\nResponsibilities:\n- Design and implement responsive web UIs\n- Collaborate with UX designers and backend engineers\n- Mentor junior developers\n- Participate in code reviews and architectural decisions",
        "requirements": ["5+ years of frontend experience", "Expert in React/TypeScript", "System design knowledge"],
        "skills_required": ["React", "TypeScript", "Next.js", "GraphQL", "System Design"],
        "experience_min": 5,
        "experience_max": 10,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-1",
        "posted_at": "2026-03-27T10:00:00Z",
    },
    {
        "title": "Backend Engineer - Python",
        "company_name": "Flipkart Internet Pvt Ltd",
        "location": "Bangalore",
        "is_remote": False,
        "salary_min_lpa": 25,
        "salary_max_lpa": 40,
        "description": "Build and scale India's largest e-commerce platform. Work on high-throughput distributed systems handling millions of transactions during Big Billion Days.\n\nWhat you'll do:\n- Design microservices for order management\n- Optimize database queries for scale\n- Build real-time inventory systems\n- Implement event-driven architectures",
        "requirements": ["3+ years Python experience", "Distributed systems knowledge", "SQL/NoSQL databases"],
        "skills_required": ["Python", "FastAPI", "PostgreSQL", "Redis", "Kafka", "Docker"],
        "experience_min": 3,
        "experience_max": 7,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-2",
        "posted_at": "2026-03-26T08:30:00Z",
    },
    {
        "title": "Data Scientist - ML Platform",
        "company_name": "Swiggy",
        "location": "Bangalore",
        "is_remote": True,
        "salary_min_lpa": 28,
        "salary_max_lpa": 45,
        "description": "Build ML models that power Swiggy's recommendation engine, delivery time prediction, and fraud detection systems. Your models will directly impact millions of orders daily.",
        "requirements": ["MS/PhD in CS or Statistics preferred", "Strong ML fundamentals", "Production ML experience"],
        "skills_required": ["Python", "PyTorch", "MLflow", "SQL", "Spark", "A/B Testing"],
        "experience_min": 3,
        "experience_max": 8,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-3",
        "posted_at": "2026-03-25T14:00:00Z",
    },
    {
        "title": "Product Manager - Payments",
        "company_name": "Razorpay",
        "location": "Bangalore",
        "is_remote": False,
        "salary_min_lpa": 30,
        "salary_max_lpa": 50,
        "description": "Lead the payments product roadmap at one of India's fastest-growing fintech companies. Define strategy for UPI, cards, and net banking payment flows.",
        "requirements": ["5+ years PM experience", "Fintech domain knowledge", "Data-driven decision making"],
        "skills_required": ["Product Strategy", "UPI", "Payments", "Analytics", "SQL"],
        "experience_min": 5,
        "experience_max": 10,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-4",
        "posted_at": "2026-03-28T06:00:00Z",
    },
    {
        "title": "Full Stack Developer",
        "company_name": "Freshworks",
        "location": "Chennai",
        "is_remote": True,
        "salary_min_lpa": 18,
        "salary_max_lpa": 30,
        "description": "Build SaaS products used by 60,000+ businesses worldwide. Work across the stack with React frontend and Ruby/Node.js backend services.",
        "requirements": ["2+ years full stack experience", "SaaS product experience preferred"],
        "skills_required": ["React", "Node.js", "Ruby on Rails", "PostgreSQL", "AWS"],
        "experience_min": 2,
        "experience_max": 6,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-5",
        "posted_at": "2026-03-27T12:00:00Z",
    },
    {
        "title": "DevOps Engineer",
        "company_name": "Tata Consultancy Services",
        "location": "Mumbai",
        "is_remote": False,
        "salary_min_lpa": 12,
        "salary_max_lpa": 22,
        "description": "Manage CI/CD pipelines and cloud infrastructure for enterprise clients. Automate deployments and ensure 99.99% uptime for mission-critical systems.",
        "requirements": ["3+ years DevOps experience", "AWS/Azure certified preferred"],
        "skills_required": ["AWS", "Kubernetes", "Terraform", "Jenkins", "Docker", "Linux"],
        "experience_min": 3,
        "experience_max": 7,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-6",
        "posted_at": "2026-03-24T09:00:00Z",
    },
    {
        "title": "Software Engineer - Fresher",
        "company_name": "Infosys",
        "location": "Pune",
        "is_remote": False,
        "salary_min_lpa": 3.5,
        "salary_max_lpa": 6,
        "description": "Join Infosys as a fresher and kickstart your career in technology. You'll go through a comprehensive training program at our Mysore campus before being assigned to a project.",
        "requirements": ["BE/BTech in CS/IT", "60% or above aggregate"],
        "skills_required": ["Java", "SQL", "Data Structures", "OOP"],
        "experience_min": 0,
        "experience_max": 1,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-7",
        "posted_at": "2026-03-26T07:00:00Z",
    },
    {
        "title": "Mobile Developer - React Native",
        "company_name": "PhonePe",
        "location": "Bangalore",
        "is_remote": False,
        "salary_min_lpa": 22,
        "salary_max_lpa": 38,
        "description": "Build India's most-used UPI app. Work on features that process 5+ billion transactions monthly. Focus on performance optimization and delightful user experiences.",
        "requirements": ["3+ years mobile development", "React Native expertise", "Published apps"],
        "skills_required": ["React Native", "JavaScript", "TypeScript", "iOS", "Android"],
        "experience_min": 3,
        "experience_max": 7,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-8",
        "posted_at": "2026-03-27T15:30:00Z",
    },
    {
        "title": "QA Automation Engineer",
        "company_name": "Wipro Technologies",
        "location": "Hyderabad",
        "is_remote": True,
        "salary_min_lpa": 8,
        "salary_max_lpa": 15,
        "description": "Design and maintain automated testing frameworks for enterprise applications. Write end-to-end tests and ensure quality across multiple product releases.",
        "requirements": ["2+ years QA automation", "Selenium/Playwright experience"],
        "skills_required": ["Selenium", "Python", "Playwright", "CI/CD", "JIRA"],
        "experience_min": 2,
        "experience_max": 5,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-9",
        "posted_at": "2026-03-23T11:00:00Z",
    },
    {
        "title": "Cloud Architect",
        "company_name": "Amazon",
        "location": "Hyderabad",
        "is_remote": False,
        "salary_min_lpa": 45,
        "salary_max_lpa": 70,
        "description": "Design and implement large-scale cloud solutions for Amazon's India operations. Work with AWS services to build resilient, cost-optimized architectures.",
        "requirements": ["8+ years experience", "AWS Solutions Architect certified", "Large-scale distributed systems"],
        "skills_required": ["AWS", "System Design", "Microservices", "CDK", "Python", "Networking"],
        "experience_min": 8,
        "experience_max": 15,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-10",
        "posted_at": "2026-03-28T04:00:00Z",
    },
    {
        "title": "Frontend Developer - React",
        "company_name": "Meesho",
        "location": "Delhi NCR",
        "is_remote": True,
        "salary_min_lpa": 15,
        "salary_max_lpa": 28,
        "description": "Build the frontend for India's fastest-growing social commerce platform. Create mobile-first experiences for millions of resellers and buyers.",
        "requirements": ["2+ years React experience", "Mobile-first development"],
        "skills_required": ["React", "JavaScript", "CSS", "Redux", "REST APIs"],
        "experience_min": 2,
        "experience_max": 5,
        "source": "naukri",
        "source_url": "https://www.naukri.com/job-listings-example-11",
        "posted_at": "2026-03-26T16:00:00Z",
    },
    {
        "title": "AI/ML Engineer",
        "company_name": "Microsoft India",
        "location": "Hyderabad",
        "is_remote": False,
        "salary_min_lpa": 35,
        "salary_max_lpa": 60,
        "description": "Work on cutting-edge AI models for Microsoft's product suite including Copilot, Bing, and Azure AI services. Research and deploy production ML systems.",
        "requirements": ["4+ years ML experience", "Published papers preferred", "Strong coding skills"],
        "skills_required": ["Python", "PyTorch", "LLMs", "Azure ML", "NLP", "Transformers"],
        "experience_min": 4,
        "experience_max": 10,
        "source": "linkedin",
        "source_url": "https://www.linkedin.com/jobs/view/example-12",
        "posted_at": "2026-03-27T08:00:00Z",
    },
]


def seed():
    sb = get_service_client()

    # Normalize company names and add defaults.
    for job in SAMPLE_JOBS:
        job["company_normalized"] = normalize(job["company_name"])
        job.setdefault("is_active", True)
        job.setdefault("freshness_score", 100)

    # Insert one at a time, skip duplicates caught by the unique index.
    inserted = 0
    for job in SAMPLE_JOBS:
        try:
            sb.table("jobs").insert(job).execute()
            inserted += 1
            print(f"  + {job['title']} at {job['company_name']}")
        except Exception as e:
            if "duplicate" in str(e).lower() or "23505" in str(e):
                print(f"  ~ Skipped (already exists): {job['title']} at {job['company_name']}")
            else:
                print(f"  ! Error: {job['title']} — {e}")

    print(f"\nSeeded {inserted} new jobs.")

    # Verify.
    count = sb.table("jobs").select("id", count="exact").execute()
    print(f"Total jobs in database: {count.count}")


if __name__ == "__main__":
    seed()
