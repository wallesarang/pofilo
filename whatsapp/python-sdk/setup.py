from setuptools import setup, find_packages

setup(
    name="whape",
    version="1.0.0",
    packages=find_packages(),
    package_data={"whape": ["py.typed"]},
    include_package_data=True,
)
